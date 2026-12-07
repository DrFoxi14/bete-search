#include "bete/lines.hpp"

#include "bete/image.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <limits>
#include <map>
#include <numeric>
#include <stdexcept>
#include <utility>

namespace bete::lines {
namespace {

constexpr int kNeighbors8[8][2] = {
    {1,0},{-1,0},{0,1},{0,-1},{1,1},{1,-1},{-1,1},{-1,-1}
};

struct RidgeResponse {
    int polarity{0};
    double strength{0.0};
    double normal_x{0.0};
    double normal_y{0.0};
    double eigenvalue{0.0};
    double isotropy{0.0};
    double offset_x{0.0};
    double offset_y{0.0};
};

bool calculate_ridge(const std::vector<float>& gx,
                     const std::vector<float>& gy,
                     const std::vector<float>& hxx,
                     const std::vector<float>& hxy,
                     const std::vector<float>& hyy,
                     std::size_t index,
                     double sigma_squared,
                     int polarity_mode,
                     double threshold_low,
                     RidgeResponse& out) {
    const double a = hxx[index];
    const double b = hxy[index];
    const double c = hyy[index];
    const double mean = (a + c) * 0.5;
    const double q = std::sqrt((a - c) * (a - c) * 0.25 + b * b);
    const double lambda1 = mean + q;
    const double lambda2 = mean - q;

    const int polarity = polarity_mode == 1 ? 1 :
                         polarity_mode == -1 ? -1 :
                         (lambda1 >= -lambda2 ? 1 : -1);
    const double lambda = polarity == 1 ? lambda1 : -lambda2;
    const double transverse_lambda = polarity == 1 ? lambda2 : -lambda1;
    const double eigenvalue = polarity == 1 ? lambda1 : lambda2;
    const double strength = sigma_squared * lambda;
    if (!(strength >= threshold_low) || !(lambda > 1e-12) || std::abs(eigenvalue) < 1e-12) return false;

    double nx, ny;
    const double ax = b, ay = eigenvalue - a;
    const double bx = eigenvalue - c, by = b;
    if (ax * ax + ay * ay >= bx * bx + by * by) { nx = ax; ny = ay; }
    else { nx = bx; ny = by; }
    double norm = std::hypot(nx, ny);
    if (norm < 1e-12) {
        if (std::abs(a - eigenvalue) <= std::abs(c - eigenvalue)) { nx = 1.0; ny = 0.0; }
        else { nx = 0.0; ny = 1.0; }
        norm = 1.0;
    }
    nx /= norm;
    ny /= norm;

    const double step = -(gx[index] * nx + gy[index] * ny) / eigenvalue;
    out.polarity = polarity;
    out.strength = strength;
    out.normal_x = nx;
    out.normal_y = ny;
    out.eigenvalue = eigenvalue;
    out.isotropy = transverse_lambda / lambda;
    out.offset_x = step * nx;
    out.offset_y = step * ny;
    return true;
}

bool inside_pixel(const RidgeResponse& response) {
    return !(response.offset_x > 0.5 || response.offset_x < -0.5 ||
             response.offset_y > 0.5 || response.offset_y < -0.5);
}

} // namespace

RidgeAccumulator::RidgeAccumulator(int width, int height) : width_(width), height_(height) {
    if (width <= 0 || height <= 0) throw std::invalid_argument("accumulator dimensions must be positive");
    fine_.resize(static_cast<std::size_t>(width) * static_cast<std::size_t>(height));
}

void RidgeAccumulator::put(double x, double y, double normal_x, double normal_y,
                           double strength, double sigma, int downsample,
                           int polarity, PointKind kind, double noise) {
    const int px = static_cast<int>(std::floor(x + 0.5));
    const int py = static_cast<int>(std::floor(y + 0.5));
    if (px < 0 || py < 0 || px >= width_ || py >= height_) return;
    const std::size_t index = static_cast<std::size_t>(py) * static_cast<std::size_t>(width_) + static_cast<std::size_t>(px);
    RidgePoint point{index, x, y, normal_x, normal_y, strength, sigma, noise,
                     downsample, polarity, kind, downsample > 1};
    if (downsample > 1) {
        const auto found = coarse_.find(index);
        if (found == coarse_.end() || strength > found->second.strength) coarse_[index] = point;
    } else {
        auto& current = fine_[index];
        if (!current || strength > current->strength) current = point;
    }
}

std::vector<RidgePoint> RidgeAccumulator::collect(double min_strength) const {
    std::vector<RidgePoint> result;
    result.reserve(fine_.size() / 8 + coarse_.size());
    for (const auto& point : fine_) if (point && point->strength >= min_strength) result.push_back(*point);
    for (const auto& item : coarse_) if (item.second.strength >= min_strength) result.push_back(item.second);
    return result;
}

std::vector<double> scale_list(double min_width, double max_width) {
    if (!(min_width > 0.0) || !(max_width > 0.0) || !std::isfinite(min_width) || !std::isfinite(max_width))
        throw std::invalid_argument("stroke widths must be finite and positive");
    const double start = std::max(0.75, min_width / 2.0);
    const double end = std::max(start, max_width / 2.0) * 1.15;
    std::vector<double> scales;
    for (double sigma = start; sigma <= end + 1e-9; sigma *= std::sqrt(2.0)) {
        scales.push_back(std::round(sigma * 1000.0) / 1000.0);
        if (scales.size() > 128) throw std::runtime_error("scale list exceeded safety limit");
    }
    return scales;
}

double kernel_noise_gain(const std::vector<float>& a, const std::vector<float>& b) {
    double square_a = 0.0, square_b = 0.0;
    for (const auto value : a) square_a += static_cast<double>(value) * value;
    for (const auto value : b) square_b += static_cast<double>(value) * value;
    return std::sqrt(square_a * square_b);
}

std::size_t scan_ridge_scale(const image::GrayImage& grayscale,
                             double sigma,
                             int polarity_mode,
                             double threshold_low,
                             RidgeAccumulator& accumulator,
                             double noise_sigma,
                             double noise_low) {
    if (!grayscale.valid() || grayscale.width < 3 || grayscale.height < 3)
        throw std::invalid_argument("ridge detector requires a valid image at least 3x3");
    if (!(sigma > 0.0) || !std::isfinite(sigma)) throw std::invalid_argument("sigma must be finite and positive");
    if (polarity_mode < -1 || polarity_mode > 1) throw std::invalid_argument("polarity must be -1, 0, or 1");
    if (accumulator.width() != grayscale.width || accumulator.height() != grayscale.height)
        throw std::invalid_argument("accumulator and source image dimensions differ");

    const int downsample = sigma >= 3.5 ? std::max(1, static_cast<int>(std::floor(sigma / 1.75))) : 1;
    image::GrayImage working = downsample > 1 ? image::box_down(grayscale, downsample).image : grayscale;
    const int width = working.width;
    const int height = working.height;
    const double sigma_effective = std::sqrt(std::max(0.36,
        std::pow(sigma / downsample, 2.0) - (downsample > 1 ? 1.0 / 12.0 : 0.0)));
    const auto kernels = image::make_gaussian_kernels(sigma_effective);
    const int radius = kernels.radius;

    const auto temp_smooth = image::convolve_x(working, kernels.smooth, radius);
    const auto temp_derivative1 = image::convolve_x(working, kernels.derivative1, radius);
    const auto temp_derivative2 = image::convolve_x(working, kernels.derivative2, radius);
    const auto gx_image = image::convolve_y(temp_derivative1, kernels.smooth, radius);
    const auto gy_image = image::convolve_y(temp_smooth, kernels.derivative1, radius);
    const auto hxx_image = image::convolve_y(temp_derivative2, kernels.smooth, radius);
    const auto hxy_image = image::convolve_y(temp_derivative1, kernels.derivative1, radius);
    const auto hyy_image = image::convolve_y(temp_smooth, kernels.derivative2, radius);

    const double sigma_squared = sigma_effective * sigma_effective;
    const double half = (downsample - 1) * 0.5;
    const double noise_gain = sigma_squared * kernel_noise_gain(kernels.derivative2, kernels.smooth) / downsample;
    const double noise_response = noise_gain * noise_sigma;
    const double threshold = std::max(threshold_low, noise_low * noise_response);
    const double axis_cosine = std::cos(3.0 * std::acos(-1.0) / 180.0);

    std::size_t accepted = 0;
    for (int y = 1; y < height - 1; ++y) {
        for (int x = 1; x < width - 1; ++x) {
            const std::size_t index = static_cast<std::size_t>(y) * static_cast<std::size_t>(width) + static_cast<std::size_t>(x);
            RidgeResponse response;
            if (!calculate_ridge(gx_image.pixels, gy_image.pixels,
                                 hxx_image.pixels, hxy_image.pixels, hyy_image.pixels,
                                 index, sigma_squared, polarity_mode, threshold, response)) continue;
            const double a = hxx_image.pixels[index];
            const double b = hxy_image.pixels[index];
            const double c = hyy_image.pixels[index];

            if (response.isotropy <= 0.55) {
                if (inside_pixel(response)) {
                    accumulator.put((x + response.offset_x) * downsample + half,
                                    (y + response.offset_y) * downsample + half,
                                    response.normal_x, response.normal_y, response.strength,
                                    sigma, downsample, response.polarity, PointKind::line, noise_gain);
                    ++accepted;
                    continue;
                }

                if (std::abs(response.offset_x) > 1.0 || std::abs(response.offset_y) > 1.0 ||
                    std::max(std::abs(response.normal_x), std::abs(response.normal_y)) < axis_cosine) continue;
                const int step_x = response.offset_x > 0.5 ? 1 : response.offset_x < -0.5 ? -1 : 0;
                const int step_y = response.offset_y > 0.5 ? 1 : response.offset_y < -0.5 ? -1 : 0;
                const int neighbor_x = x + step_x;
                const int neighbor_y = y + step_y;
                if (neighbor_x < 1 || neighbor_y < 1 || neighbor_x >= width - 1 || neighbor_y >= height - 1) continue;
                const std::size_t neighbor_index = static_cast<std::size_t>(neighbor_y) * static_cast<std::size_t>(width) + static_cast<std::size_t>(neighbor_x);
                if (neighbor_index < index) continue;

                RidgeResponse neighbor;
                if (!calculate_ridge(gx_image.pixels, gy_image.pixels,
                                     hxx_image.pixels, hxy_image.pixels, hyy_image.pixels,
                                     neighbor_index, sigma_squared, polarity_mode, threshold, neighbor)) continue;
                if (neighbor.polarity != response.polarity || neighbor.isotropy > 0.55 || inside_pixel(neighbor) ||
                    std::abs(neighbor.normal_x * response.normal_x + neighbor.normal_y * response.normal_y) < 0.9) continue;
                if (neighbor.offset_x * step_x + neighbor.offset_y * step_y > -0.5 ||
                    std::abs(neighbor.offset_x) > 1.0 || std::abs(neighbor.offset_y) > 1.0) continue;
                const double gradient_here = gx_image.pixels[index] * response.normal_x + gy_image.pixels[index] * response.normal_y;
                const double gradient_there = gx_image.pixels[neighbor_index] * response.normal_x + gy_image.pixels[neighbor_index] * response.normal_y;
                if (!(gradient_here * gradient_there < 0.0)) continue;
                const double fraction = gradient_here / (gradient_here - gradient_there);
                const double strength = std::min(response.strength, neighbor.strength);
                accumulator.put((x + fraction * step_x) * downsample + half,
                                (y + fraction * step_y) * downsample + half,
                                response.normal_x, response.normal_y, strength,
                                sigma, downsample, response.polarity, PointKind::line, noise_gain);
                ++accepted;
            } else {
                const double determinant = a * c - b * b;
                if (std::abs(determinant) < 1e-12) continue;
                const double dx = -(c * gx_image.pixels[index] - b * gy_image.pixels[index]) / determinant;
                const double dy = -(a * gy_image.pixels[index] - b * gx_image.pixels[index]) / determinant;
                if (!(dx > 0.5 || dx < -0.5 || dy > 0.5 || dy < -0.5)) {
                    accumulator.put((x + dx) * downsample + half, (y + dy) * downsample + half,
                                    response.normal_x, response.normal_y, response.strength,
                                    sigma, downsample, response.polarity, PointKind::isolated_blob, noise_gain);
                    ++accepted;
                    continue;
                }
                if (std::abs(dx) > 1.0 || std::abs(dy) > 1.0) continue;
                const int x0 = static_cast<int>(std::floor(x + dx));
                const int y0 = static_cast<int>(std::floor(y + dy));
                if (x0 != x || y0 != y || x0 + 1 >= width - 1 || y0 + 1 >= height - 1) continue;

                bool another_pixel_owns_extremum = false;
                const std::size_t neighbors[3] = {index + 1, index + static_cast<std::size_t>(width), index + static_cast<std::size_t>(width) + 1};
                for (const auto neighbor_index : neighbors) {
                    const double a2 = hxx_image.pixels[neighbor_index];
                    const double b2 = hxy_image.pixels[neighbor_index];
                    const double c2 = hyy_image.pixels[neighbor_index];
                    const double det2 = a2 * c2 - b2 * b2;
                    if (std::abs(det2) < 1e-12) continue;
                    const double dx2 = -(c2 * gx_image.pixels[neighbor_index] - b2 * gy_image.pixels[neighbor_index]) / det2;
                    const double dy2 = -(a2 * gy_image.pixels[neighbor_index] - b2 * gx_image.pixels[neighbor_index]) / det2;
                    if (!(dx2 > 0.5 || dx2 < -0.5 || dy2 > 0.5 || dy2 < -0.5)) {
                        another_pixel_owns_extremum = true;
                        break;
                    }
                }
                if (!another_pixel_owns_extremum) {
                    accumulator.put((x + dx) * downsample + half, (y + dy) * downsample + half,
                                    response.normal_x, response.normal_y, response.strength,
                                    sigma, downsample, response.polarity, PointKind::isolated_blob, noise_gain);
                    ++accepted;
                }
            }
        }
    }
    return accepted;
}


std::size_t scan_edges(const image::GrayImage& grayscale,
                       double sigma,
                       double threshold_low,
                       RidgeAccumulator& accumulator,
                       double noise_sigma,
                       double noise_low) {
    if (!grayscale.valid() || grayscale.width < 3 || grayscale.height < 3)
        throw std::invalid_argument("edge detector requires a valid image at least 3x3");
    if (!(sigma > 0.0) || !std::isfinite(sigma)) throw std::invalid_argument("sigma must be finite and positive");
    if (accumulator.width() != grayscale.width || accumulator.height() != grayscale.height)
        throw std::invalid_argument("accumulator and source image dimensions differ");

    const auto kernels = image::make_gaussian_kernels(sigma);
    const int radius = kernels.radius;
    const double noise_gain = sigma * kernel_noise_gain(kernels.derivative1, kernels.smooth);
    const double noise_response = noise_gain * noise_sigma;
    const double threshold = std::max(threshold_low, noise_low * noise_response);

    const auto temp_smooth = image::convolve_x(grayscale, kernels.smooth, radius);
    const auto temp_derivative1 = image::convolve_x(grayscale, kernels.derivative1, radius);
    const auto gx_image = image::convolve_y(temp_derivative1, kernels.smooth, radius);
    const auto gy_image = image::convolve_y(temp_smooth, kernels.derivative1, radius);
    std::vector<float> magnitude(grayscale.pixels.size(), 0.0f);
    for (std::size_t i = 0; i < magnitude.size(); ++i)
        magnitude[i] = static_cast<float>(std::hypot(gx_image.pixels[i], gy_image.pixels[i]));

    std::size_t accepted = 0;
    for (int y = 1; y < grayscale.height - 1; ++y) {
        for (int x = 1; x < grayscale.width - 1; ++x) {
            const std::size_t index = static_cast<std::size_t>(y) * static_cast<std::size_t>(grayscale.width) + static_cast<std::size_t>(x);
            const double m = magnitude[index];
            if (sigma * m < threshold || m <= 1e-12) continue;
            double sub_x = x;
            double sub_y = y;
            if (std::abs(gx_image.pixels[index]) >= std::abs(gy_image.pixels[index])) {
                const double left = magnitude[index - 1];
                const double right = magnitude[index + 1];
                if (!(m > left && m >= right)) continue;
                const double denominator = left - 2.0 * m + right;
                if (denominator < 0.0) sub_x += 0.5 * (left - right) / denominator;
            } else {
                const double up = magnitude[index - static_cast<std::size_t>(grayscale.width)];
                const double down = magnitude[index + static_cast<std::size_t>(grayscale.width)];
                if (!(m > up && m >= down)) continue;
                const double denominator = up - 2.0 * m + down;
                if (denominator < 0.0) sub_y += 0.5 * (up - down) / denominator;
            }
            accumulator.put(sub_x, sub_y,
                gx_image.pixels[index] / m, gy_image.pixels[index] / m,
                sigma * m, sigma, 1, 0, PointKind::line, noise_gain);
            ++accepted;
        }
    }
    return accepted;
}


namespace {

double sample_percentile(std::vector<double> values, double p) {
    if (values.empty()) return 0.0;
    std::sort(values.begin(), values.end());
    const double position = std::clamp(p * static_cast<double>(values.size() - 1),
                                  0.0, static_cast<double>(values.size() - 1));
    const auto index = static_cast<std::size_t>(std::floor(position + 0.5));
    return values[index];
}

double sample_median(std::vector<double> values) {
    if (values.empty()) return 0.0;
    std::sort(values.begin(), values.end());
    const std::size_t middle = values.size() / 2;
    if (values.size() % 2) return values[middle];
    return 0.5 * (values[middle - 1] + values[middle]);
}

double signal_value(float gray, int polarity) {
    return polarity == -1 ? 1.0 - gray : gray;
}

int rounded_tile(int value, int fallback) {
    return std::max(8, static_cast<int>(std::lround(value > 0 ? value : fallback)));
}

void chamfer_distance_transform(int width, int height,
                                const std::vector<std::uint8_t>& mask,
                                std::vector<float>& distance) {
    const std::size_t count = static_cast<std::size_t>(width) * static_cast<std::size_t>(height);
    distance.resize(count);
    for (std::size_t i = 0; i < count; ++i) distance[i] = mask[i] ? 1e6f : 0.0f;

    constexpr float diagonal = 1.414f;
    for (int y = 1; y < height - 1; ++y) {
        for (int x = 1; x < width - 1; ++x) {
            const std::size_t i = static_cast<std::size_t>(y) * width + x;
            if (distance[i] <= 0.0f) continue;
            distance[i] = std::min({distance[i],
                distance[i - 1] + 1.0f,
                distance[i - static_cast<std::size_t>(width)] + 1.0f,
                distance[i - static_cast<std::size_t>(width) - 1] + diagonal,
                distance[i - static_cast<std::size_t>(width) + 1] + diagonal});
        }
    }
    for (int y = height - 2; y >= 1; --y) {
        for (int x = width - 2; x >= 1; --x) {
            const std::size_t i = static_cast<std::size_t>(y) * width + x;
            if (distance[i] <= 0.0f) continue;
            distance[i] = std::min({distance[i],
                distance[i + 1] + 1.0f,
                distance[i + static_cast<std::size_t>(width)] + 1.0f,
                distance[i + static_cast<std::size_t>(width) + 1] + diagonal,
                distance[i + static_cast<std::size_t>(width) - 1] + diagonal});
        }
    }
}

} // namespace

double estimate_noise(const image::GrayImage& grayscale, const NoiseOptions& options) {
    if (!grayscale.valid()) throw std::invalid_argument("noise estimation requires a valid grayscale image");
    const int width = grayscale.width, height = grayscale.height;
    const std::size_t count = grayscale.pixels.size();

    int polarity = options.polarity;
    if (polarity != 1 && polarity != -1) {
        const std::size_t stride = std::max<std::size_t>(1, count / 20000);
        std::vector<double> sample;
        sample.reserve(std::min<std::size_t>(count, 20000));
        for (std::size_t i = 0; i < count; i += stride) sample.push_back(grayscale.pixels[i]);
        polarity = sample_median(std::move(sample)) >= 0.5 ? 1 : -1;
    }

    // Estimate sigma from the lower quartile of the absolute discrete Laplacian.
    const std::size_t lap_stride = std::max<std::size_t>(1, count / 250000);
    std::vector<double> laplacian;
    laplacian.reserve(std::min<std::size_t>(count / lap_stride, 250000));
    for (std::size_t k = 0; k < count; k += lap_stride) {
        const int x = static_cast<int>(k % static_cast<std::size_t>(width));
        const int y = static_cast<int>(k / static_cast<std::size_t>(width));
        if (x < 1 || y < 1 || x >= width - 1 || y >= height - 1) continue;
        const double value =
            grayscale.at(x - 1, y - 1) - 2.0 * grayscale.at(x, y - 1) + grayscale.at(x + 1, y - 1)
          - 2.0 * grayscale.at(x - 1, y) + 4.0 * grayscale.at(x, y) - 2.0 * grayscale.at(x + 1, y)
          + grayscale.at(x - 1, y + 1) - 2.0 * grayscale.at(x, y + 1) + grayscale.at(x + 1, y + 1);
        laplacian.push_back(std::abs(value));
    }
    if (laplacian.empty()) return 0.0;
    const double sigma0 = sample_percentile(std::move(laplacian), 0.25) / 0.3186 / 6.0;

    // Estimate a robust local paper level using overlapping 3x3 tile neighborhoods.
    const int fallback_tile = std::max(8, static_cast<int>(std::lround(0.06 * std::min(width, height))));
    const int tile = rounded_tile(options.tile, fallback_tile);
    const int tiles_x = (width + tile - 1) / tile;
    const int tiles_y = (height + tile - 1) / tile;
    std::vector<float> tile_paper(static_cast<std::size_t>(tiles_x) * tiles_y, 1.0f);
    for (int ty = 0; ty < tiles_y; ++ty) {
        for (int tx = 0; tx < tiles_x; ++tx) {
            std::vector<double> values;
            const int x1 = std::min(width, (tx + 1) * tile);
            const int y1 = std::min(height, (ty + 1) * tile);
            for (int y = ty * tile; y < y1; y += 2)
                for (int x = tx * tile; x < x1; x += 2)
                    values.push_back(signal_value(grayscale.at(x, y), polarity));
            tile_paper[static_cast<std::size_t>(ty) * tiles_x + tx] =
                static_cast<float>(sample_percentile(std::move(values), 0.9));
        }
    }

    std::vector<float> smoothed_paper(tile_paper.size(), 1.0f);
    for (int ty = 0; ty < tiles_y; ++ty) {
        for (int tx = 0; tx < tiles_x; ++tx) {
            std::vector<double> neighbors;
            for (int dy = -1; dy <= 1; ++dy) {
                for (int dx = -1; dx <= 1; ++dx) {
                    const int x = tx + dx, y = ty + dy;
                    if (x >= 0 && y >= 0 && x < tiles_x && y < tiles_y)
                        neighbors.push_back(tile_paper[static_cast<std::size_t>(y) * tiles_x + x]);
                }
            }
            const std::size_t index = static_cast<std::size_t>(ty) * tiles_x + tx;
            smoothed_paper[index] = static_cast<float>(
                std::max<double>(tile_paper[index], sample_median(std::move(neighbors))));
        }
    }

    const double contrast = options.contrast;
    const double tau = std::max(4.0 * sigma0, 0.5 * contrast);
    std::vector<std::uint8_t> background(count, 0);
    for (int y = 0; y < height; ++y) {
        const int ty = std::min(tiles_y - 1, y / tile);
        for (int x = 0; x < width; ++x) {
            const int tx = std::min(tiles_x - 1, x / tile);
            const std::size_t index = static_cast<std::size_t>(y) * width + x;
            const double paper = smoothed_paper[static_cast<std::size_t>(ty) * tiles_x + tx];
            if (signal_value(grayscale.pixels[index], polarity) >= paper - tau) background[index] = 1;
        }
    }

    // Recover white-noise variance from first-, second-, and third-neighbor differences.
    std::array<double, 3> variance{};
    constexpr std::size_t cap = 200000;
    const std::size_t diff_stride = std::max<std::size_t>(1, count / 400000);
    bool enough_samples = true;
    for (int distance = 1; distance <= 3; ++distance) {
        std::vector<double> differences;
        differences.reserve(std::min<std::size_t>(cap, count / diff_stride));
        for (std::size_t i = 0; i < count && differences.size() < cap; i += diff_stride) {
            if (!background[i]) continue;
            const int x = static_cast<int>(i % static_cast<std::size_t>(width));
            if (x + distance < width) {
                const std::size_t neighbor = i + static_cast<std::size_t>(distance);
                if (background[neighbor])
                    differences.push_back(std::abs(grayscale.pixels[neighbor] - grayscale.pixels[i]));
            }
            const std::size_t vertical = i + static_cast<std::size_t>(distance) * width;
            if (vertical < count && background[vertical])
                differences.push_back(std::abs(grayscale.pixels[vertical] - grayscale.pixels[i]));
        }
        if (differences.size() < 500) { enough_samples = false; break; }
        const double robust_sigma = 1.4826 * sample_percentile(std::move(differences), 0.5);
        variance[static_cast<std::size_t>(distance - 1)] = robust_sigma * robust_sigma;
    }
    if (!enough_samples) return sigma0;

    double twice_variance = 3.0 * variance[0] - 3.0 * variance[1] + variance[2];
    twice_variance = std::max(0.0, std::min(variance[0], twice_variance));
    return std::sqrt(twice_variance / 2.0);
}

double InkModel::paper_at(double x, double y) const {
    if (tiles_x <= 0 || tiles_y <= 0 || paper_tiles.empty()) return 1.0;
    const double fx = std::clamp((x + 0.5) / tile_size - 0.5, 0.0, static_cast<double>(tiles_x - 1));
    const double fy = std::clamp((y + 0.5) / tile_size - 0.5, 0.0, static_cast<double>(tiles_y - 1));
    const int x0 = static_cast<int>(std::floor(fx));
    const int y0 = static_cast<int>(std::floor(fy));
    const int x1 = std::min(tiles_x - 1, x0 + 1);
    const int y1 = std::min(tiles_y - 1, y0 + 1);
    const double ax = fx - x0, ay = fy - y0;
    const auto at = [&](int tx, int ty) {
        return paper_tiles[static_cast<std::size_t>(ty) * tiles_x + tx];
    };
    const double top = at(x0, y0) * (1.0 - ax) + at(x1, y0) * ax;
    const double bottom = at(x0, y1) * (1.0 - ax) + at(x1, y1) * ax;
    return top * (1.0 - ay) + bottom * ay;
}

double InkModel::ink_at(double x, double y) const {
    if (!grayscale.valid()) return 0.0;
    const double paper = paper_at(x, y);
    const double denominator = paper - ink_level;
    if (denominator < minimum_contrast) return 0.0;
    const double value = image::bilinear(grayscale, x, y);
    const double signal = dark_ink ? value : 1.0 - value;
    return std::clamp((paper - signal) / denominator, 0.0, 1.0);
}

bool InkModel::is_ink(int x, int y) const {
    if (x < 0 || y < 0 || x >= grayscale.width || y >= grayscale.height) return false;
    const std::size_t index = static_cast<std::size_t>(y + 1) * padded_width + (x + 1);
    return index < mask.size() && mask[index] != 0;
}

double InkModel::distance_to_paper(int x, int y) const {
    if (x < 0 || y < 0 || x >= grayscale.width || y >= grayscale.height) return 0.0;
    const std::size_t index = static_cast<std::size_t>(y + 1) * padded_width + (x + 1);
    return index < distance_transform.size() ? distance_transform[index] : 0.0;
}

std::optional<InkModel> build_ink_model(const image::GrayImage& grayscale,
                                        double noise_sigma,
                                        int polarity,
                                        int tile_size,
                                        double mask_fraction) {
    if (!grayscale.valid()) throw std::invalid_argument("ink model requires a valid grayscale image");
    if (polarity != 1 && polarity != -1) throw std::invalid_argument("ink model polarity must be +1 or -1");
    if (!(noise_sigma >= 0.0) || !std::isfinite(noise_sigma))
        throw std::invalid_argument("noise sigma must be finite and non-negative");
    if (!(mask_fraction > 0.0 && mask_fraction < 1.0))
        throw std::invalid_argument("mask fraction must be in (0,1)");

    InkModel model;
    model.grayscale = grayscale;
    model.dark_ink = polarity != -1;
    model.tile_size = rounded_tile(tile_size, 48);
    model.tiles_x = (grayscale.width + model.tile_size - 1) / model.tile_size;
    model.tiles_y = (grayscale.height + model.tile_size - 1) / model.tile_size;
    model.padded_width = grayscale.width + 2;
    model.padded_height = grayscale.height + 2;
    model.minimum_contrast = std::max(0.15, 6.0 * noise_sigma);

    const auto signal_at = [&](int x, int y) {
        return signal_value(grayscale.at(x, y), polarity);
    };
    std::vector<float> tile_paper(static_cast<std::size_t>(model.tiles_x) * model.tiles_y, 1.0f);
    std::vector<float> tile_minimum(tile_paper.size(), 1.0f);
    for (int ty = 0; ty < model.tiles_y; ++ty) {
        for (int tx = 0; tx < model.tiles_x; ++tx) {
            std::vector<double> values;
            const int x1 = std::min(grayscale.width, (tx + 1) * model.tile_size);
            const int y1 = std::min(grayscale.height, (ty + 1) * model.tile_size);
            for (int y = ty * model.tile_size; y < y1; y += 2)
                for (int x = tx * model.tile_size; x < x1; x += 2)
                    values.push_back(signal_at(x, y));
            if (values.empty()) continue;
            std::sort(values.begin(), values.end());
            const std::size_t p90 = static_cast<std::size_t>(std::floor(0.9 * (values.size() - 1)));
            const std::size_t low_index = std::min<std::size_t>(2, values.size() - 1);
            const std::size_t index = static_cast<std::size_t>(ty) * model.tiles_x + tx;
            tile_paper[index] = static_cast<float>(values[p90]);
            tile_minimum[index] = static_cast<float>(values[low_index]);
        }
    }

    model.paper_tiles.resize(tile_paper.size(), 1.0f);
    std::vector<double> ink_samples;
    for (int ty = 0; ty < model.tiles_y; ++ty) {
        for (int tx = 0; tx < model.tiles_x; ++tx) {
            std::vector<double> neighbors;
            for (int dy = -1; dy <= 1; ++dy) {
                for (int dx = -1; dx <= 1; ++dx) {
                    const int x = tx + dx, y = ty + dy;
                    if (x >= 0 && y >= 0 && x < model.tiles_x && y < model.tiles_y)
                        neighbors.push_back(tile_paper[static_cast<std::size_t>(y) * model.tiles_x + x]);
                }
            }
            const std::size_t index = static_cast<std::size_t>(ty) * model.tiles_x + tx;
            model.paper_tiles[index] = static_cast<float>(
                std::max<double>(tile_paper[index], sample_median(std::move(neighbors))));
            if (tile_minimum[index] < model.paper_tiles[index] - 0.2)
                ink_samples.push_back(tile_minimum[index]);
        }
    }
    if (ink_samples.empty()) return std::nullopt;
    model.ink_level = sample_median(std::move(ink_samples));

    const std::size_t padded_count = static_cast<std::size_t>(model.padded_width) * model.padded_height;
    model.mask.assign(padded_count, 0);
    std::size_t ink_pixels = 0;
    for (int y = 0; y < grayscale.height; ++y) {
        for (int x = 0; x < grayscale.width; ++x) {
            const double paper = model.paper_at(x, y);
            if (paper - model.ink_level < model.minimum_contrast) continue;
            if (signal_at(x, y) < paper - mask_fraction * (paper - model.ink_level)) {
                const std::size_t index = static_cast<std::size_t>(y + 1) * model.padded_width + (x + 1);
                model.mask[index] = 1;
                ++ink_pixels;
            }
        }
    }
    if (ink_pixels == 0) return std::nullopt;
    chamfer_distance_transform(model.padded_width, model.padded_height,
                               model.mask, model.distance_transform);
    return model;
}


std::optional<double> thinnest_stroke(const image::GrayImage& grayscale,
                                      double contrast,
                                      int polarity) {
    if(!grayscale.valid())throw std::invalid_argument("thinnest-stroke estimation requires a valid image");
    if(polarity < -1 || polarity > 1)throw std::invalid_argument("polarity must be -1, 0, or 1");
    std::vector<double> sample;
    const std::size_t count=grayscale.pixels.size();
    const std::size_t stride=std::max<std::size_t>(1,count/20000);
    for(std::size_t i=0;i<count;i+=stride)sample.push_back(grayscale.pixels[i]);
    const int resolved_polarity=polarity==0?(sample_median(sample)>=0.5?1:-1):polarity;

    NoiseOptions noise_options;
    noise_options.contrast=contrast;
    noise_options.polarity=resolved_polarity;
    const double noise=estimate_noise(grayscale,noise_options);
    const int tile=std::max(8,static_cast<int>(std::lround(0.04*std::min(grayscale.width,grayscale.height))));
    const auto model=build_ink_model(grayscale,noise,resolved_polarity,tile,0.25);
    if(!model)return std::nullopt;

    std::vector<double> values;
    for(int y=1;y<grayscale.height-1;++y){
        for(int x=1;x<grayscale.width-1;++x){
            if(!model->is_ink(x,y))continue;
            const double distance=model->distance_to_paper(x,y);
            bool local_maximum=true;
            for(const auto& offset:kNeighbors8){
                if(model->distance_to_paper(x+offset[0],y+offset[1])>distance){
                    local_maximum=false;break;
                }
            }
            if(local_maximum)values.push_back(2.0*distance-1.0);
        }
    }
    if(values.size()<50)return std::nullopt;
    return sample_percentile(std::move(values),0.1);
}

PreparedImage prepare_image(const image::GrayImage& grayscale,const PrepareOptions& options) {
    if(!grayscale.valid())throw std::invalid_argument("image preparation requires a valid grayscale image");
    if(!(options.min_width>0.0)||!std::isfinite(options.min_width)||
       !(options.max_width_frac>0.0)||!std::isfinite(options.max_width_frac)||
       !(options.min_stroke_px>0.0)||!std::isfinite(options.min_stroke_px))
        throw std::invalid_argument("invalid image preparation settings");
    const int original_width=grayscale.width,original_height=grayscale.height;
    double max_width=options.max_width;
    if(!(max_width>0.0)||!std::isfinite(max_width))
        max_width=std::max(3.0*options.min_width,options.max_width_frac*std::min(original_width,original_height));

    PreparedImage result;
    result.original_width=original_width;result.original_height=original_height;
    result.width=original_width;result.height=original_height;
    result.effective_max_width=max_width;
    result.scale_reason="rezoluția originală";
    result.thinnest_stroke=std::nullopt;

    double factor=1.0;
    const double pixel_count=static_cast<double>(original_width)*original_height;
    if(options.max_pixels>0&&pixel_count>static_cast<double>(options.max_pixels)){
        const double budget_factor=std::sqrt(pixel_count/static_cast<double>(options.max_pixels));
        result.thinnest_stroke=thinnest_stroke(grayscale,options.contrast,options.polarity);
        const double feature_factor=result.thinnest_stroke
            ?std::max(1.0,*result.thinnest_stroke/options.min_stroke_px):1.0;
        factor=std::min(budget_factor,feature_factor);
        if(factor<1.05){
            factor=1.0;
            result.budget_exceeded=true;
            if(result.thinnest_stroke){
                result.scale_reason="rezoluția originală: cele mai subțiri trăsături au aproximativ "+
                    std::to_string(*result.thinnest_stroke)+" px; micșorarea le-ar duce sub "+
                    std::to_string(options.min_stroke_px)+" px";
            }else{
                result.scale_reason="rezoluția originală: grosimea trăsăturilor fine nu s-a putut măsura, deci nu se micșorează";
            }
        }else{
            result.budget_exceeded=factor<budget_factor;
            result.scale_reason="micșorată de "+std::to_string(factor)+"× (buget "+
                std::to_string(options.max_pixels/1000000.0)+" MP)";
        }
    }
    if(factor>1.0){
        const int target_width=std::max(8,static_cast<int>(std::lround(original_width/factor)));
        const int target_height=std::max(8,static_cast<int>(std::lround(original_height/factor)));
        result.gray=image::resample_area(grayscale,target_width,target_height);
        result.width=target_width;result.height=target_height;
        result.scale_x=static_cast<double>(original_width)/target_width;
        result.scale_y=static_cast<double>(original_height)/target_height;
        result.scale=std::sqrt(result.scale_x*result.scale_y);
    }else{
        result.gray=grayscale;
    }
    result.working_min_width=result.scale==1.0
        ?options.min_width:std::max(0.5,options.min_width/result.scale);
    result.working_max_width=result.scale==1.0
        ?max_width:std::max(result.working_min_width,max_width/result.scale);
    result.working_edge_sigma=result.scale==1.0
        ?1.2:std::max(0.6,1.2/result.scale);
    return result;
}


DetectionStageResult scan_stage(const image::GrayImage& grayscale,
                                const DetectionStageOptions& options) {
    if(!grayscale.valid()||grayscale.width<3||grayscale.height<3)
        throw std::invalid_argument("detector scan stage requires an image at least 3x3");
    if(options.polarity < -1 || options.polarity > 2)
        throw std::invalid_argument("polarity must be -1, 0, 1, or 2 (both)");
    if(!(options.threshold_low>=0.0)||!std::isfinite(options.threshold_low)||
       !(options.noise_low>=0.0)||!std::isfinite(options.noise_low)||
       !(options.contrast>=0.0)||!std::isfinite(options.contrast))
        throw std::invalid_argument("detector thresholds must be finite and non-negative");

    DetectionStageResult result;
    if(options.fixed_noise_sigma){
        if(!(*options.fixed_noise_sigma>=0.0)||!std::isfinite(*options.fixed_noise_sigma))
            throw std::invalid_argument("fixed noise sigma must be finite and non-negative");
        result.noise_sigma=*options.fixed_noise_sigma;
    }else if(options.auto_noise){
        NoiseOptions noise_options;
        noise_options.polarity=options.polarity==2?0:options.polarity;
        noise_options.contrast=options.contrast;
        result.noise_sigma=estimate_noise(grayscale,noise_options);
    }

    RidgeAccumulator accumulator(grayscale.width,grayscale.height);
    if(options.mode==DetectionMode::edges){
        if(!(options.edge_sigma>0.0)||!std::isfinite(options.edge_sigma))
            throw std::invalid_argument("edge sigma must be finite and positive");
        result.scales={options.edge_sigma};
        scan_edges(grayscale,options.edge_sigma,options.threshold_low,accumulator,
                   result.noise_sigma,options.noise_low);
        result.polarity=0;
    }else{
        int polarity=options.polarity;
        if(polarity==0){
            std::vector<double> sample;
            const std::size_t count=grayscale.pixels.size();
            const std::size_t stride=std::max<std::size_t>(1,count/20000);
            sample.reserve(std::min<std::size_t>(count,20000));
            for(std::size_t i=0;i<count;i+=stride)sample.push_back(grayscale.pixels[i]);
            polarity=sample_median(std::move(sample))>=0.5?1:-1;
        }else if(polarity==2){
            polarity=0;
        }
        result.polarity=polarity;
        const double max_width=(options.max_width>0.0&&std::isfinite(options.max_width))
            ?options.max_width
            :std::max(3.0*options.min_width,options.max_width_frac*std::min(grayscale.width,grayscale.height));
        result.scales=scale_list(options.min_width,max_width);
        for(const double scale:result.scales)
            scan_ridge_scale(grayscale,scale,polarity,options.threshold_low,accumulator,
                             result.noise_sigma,options.noise_low);
    }
    result.candidates=accumulator.collect(options.threshold_low);
    result.raw_points=result.candidates.size();
    result.alive_points=0;
    result.postprocessed=false; // validation/suppression are intentionally separate pending stages
    return result;
}


std::optional<ProfileMeasurement> measure_profile(
    const image::GrayImage& grayscale,double x,double y,
    double normal_x,double normal_y,double sigma,int polarity,double search_radius) {
    if(!grayscale.valid()||!(sigma>0.0)||!std::isfinite(sigma)||
       !(search_radius>=0.0)||!std::isfinite(search_radius)||
       !std::isfinite(x)||!std::isfinite(y)||
       !std::isfinite(normal_x)||!std::isfinite(normal_y))
        return std::nullopt;
    const double step=0.25;
    const double outside=std::max(1.3*sigma+1.5,search_radius+2.0);
    const double extent=outside+sigma+2.0;
    const int samples=static_cast<int>(std::ceil(extent/step));
    const int outer=static_cast<int>(std::ceil(outside/step));
    if(samples<=0||samples>65536)return std::nullopt;

    std::vector<double> profile(static_cast<std::size_t>(2*samples+1));
    for(int k=-samples;k<=samples;++k){
        const double value=image::bilinear(grayscale,x+k*step*normal_x,y+k*step*normal_y);
        profile[static_cast<std::size_t>(k+samples)]=polarity>=0?1.0-value:value;
    }
    std::vector<double> left,right;
    left.reserve(static_cast<std::size_t>(samples-outer+1));
    right.reserve(static_cast<std::size_t>(samples-outer+1));
    for(int k=outer;k<=samples;++k){
        left.push_back(profile[static_cast<std::size_t>(samples-k)]);
        right.push_back(profile[static_cast<std::size_t>(samples+k)]);
    }
    const double bg_left=sample_percentile(std::move(left),0.25);
    const double bg_right=sample_percentile(std::move(right),0.25);
    const auto baseline=[&](int k){
        return bg_left+(bg_right-bg_left)*static_cast<double>(k+samples)/(2.0*samples);
    };
    const int search_samples=static_cast<int>(std::lround(search_radius/step));
    int center_index=0;
    double peak=-std::numeric_limits<double>::infinity();
    for(int k=-search_samples;k<=search_samples;++k){
        const double response=profile[static_cast<std::size_t>(k+samples)]-baseline(k);
        if(response>peak){peak=response;center_index=k;}
    }
    if(peak<=0.01)return std::nullopt;

    const auto walk=[&](int direction){
        double minimum=std::numeric_limits<double>::infinity();
        int last=center_index;
        for(int k=center_index;std::abs(k)<=std::min(samples,outer+4);k+=direction){
            const double response=profile[static_cast<std::size_t>(k+samples)]-baseline(k);
            if(response<=0.04*peak)return k;
            if(response>minimum+0.12*peak+0.01&&std::abs(k-center_index)*step>0.5)return last;
            if(response<minimum){minimum=response;last=k;}
        }
        return last;
    };
    const int left_edge=walk(-1),right_edge=walk(1);
    double area=0.0,first_moment=0.0,second_moment=0.0;
    for(int k=left_edge;k<=right_edge;++k){
        const double response=profile[static_cast<std::size_t>(k+samples)]-baseline(k);
        if(response>0.0){
            const double weight=response*step;
            const double position=k*step;
            area+=weight;first_moment+=weight*position;second_moment+=weight*position*position;
        }
    }
    if(!(area>0.0))return std::nullopt;
    const double offset=first_moment/area;
    return ProfileMeasurement{offset,area,peak,
        std::max(0.0,second_moment/area-offset*offset)};
}

double body_contrast(const image::GrayImage& grayscale,double x,double y,
                     double normal_x,double normal_y,double width,int polarity,double fraction) {
    if(!grayscale.valid()||!(width>=0.0)||!std::isfinite(width)||
       !(fraction>0.0&&fraction<=1.0))return 0.0;
    const double half=std::max(0.75,fraction*width);
    const double outer1=0.5*width+1.0;
    const double outer2=outer1+std::max(2.0,0.25*width);
    const double step=std::max(0.25,half/12.0);
    double body=0.0,body_count=0.0,background=0.0,background_count=0.0;
    for(double offset=-outer2;offset<=outer2+1e-9;offset+=step){
        const double absolute=std::abs(offset);
        if(absolute>half&&absolute<outer1)continue;
        const double intensity=image::bilinear(
            grayscale,x+offset*normal_x,y+offset*normal_y);
        const double ink=polarity>=0?1.0-intensity:intensity;
        if(absolute<=half){body+=ink;body_count+=1.0;}
        else{background+=ink;background_count+=1.0;}
    }
    return body_count>0.0&&background_count>0.0
        ?body/body_count-background/background_count:0.0;
}

std::optional<BlobMeasurement> measure_blob(
    const image::GrayImage& grayscale,double x,double y,double sigma,int polarity) {
    if(!grayscale.valid()||!(sigma>0.0)||!std::isfinite(sigma))return std::nullopt;
    const double radius=1.3*sigma+1.5,radius2=radius+2.0;
    const int x0=std::max(0,static_cast<int>(std::floor(x-radius2)));
    const int x1=std::min(grayscale.width-1,static_cast<int>(std::ceil(x+radius2)));
    const int y0=std::max(0,static_cast<int>(std::floor(y-radius2)));
    const int y1=std::min(grayscale.height-1,static_cast<int>(std::ceil(y+radius2)));
    std::vector<double> ring;
    for(int yy=y0;yy<=y1;++yy)for(int xx=x0;xx<=x1;++xx){
        const double distance=std::hypot(xx-x,yy-y);
        if(distance>=radius&&distance<=radius2){
            const double value=grayscale.at(xx,yy);
            ring.push_back(polarity>=0?1.0-value:value);
        }
    }
    const double background=sample_median(std::move(ring));
    double area=0.0,mx=0.0,my=0.0,top=0.0,sxx=0.0,syy=0.0,sxy=0.0;
    for(int yy=y0;yy<=y1;++yy)for(int xx=x0;xx<=x1;++xx){
        if(std::hypot(xx-x,yy-y)>=radius)continue;
        const double value=grayscale.at(xx,yy);
        const double excess=(polarity>=0?1.0-value:value)-background;
        if(excess>0.0){
            area+=excess;mx+=excess*xx;my+=excess*yy;
            sxx+=excess*xx*xx;syy+=excess*yy*yy;sxy+=excess*xx*yy;
            top=std::max(top,excess);
        }
    }
    if(!(area>0.0)||top<0.02)return std::nullopt;
    const double cx=mx/area,cy=my/area;
    const double vxx=sxx/area-cx*cx+1.0/12.0;
    const double vyy=syy/area-cy*cy+1.0/12.0;
    const double vxy=sxy/area-cx*cy;
    const double trace=vxx+vyy,root=std::hypot(vxx-vyy,2.0*vxy);
    const double lambda2=std::max(1e-9,(trace-root)*0.5);
    const double elongation=std::sqrt(std::max(0.0,(trace+root)*0.5)/lambda2);
    return BlobMeasurement{cx,cy,area,top,elongation};
}



std::size_t validate_candidates(const image::GrayImage& grayscale,
                                DetectionStageResult& stage,
                                double contrast) {
    if(!grayscale.valid()||grayscale.width<3||grayscale.height<3)
        throw std::invalid_argument("candidate validation requires an image at least 3x3");
    if(!(contrast>=0.0)||!std::isfinite(contrast))
        throw std::invalid_argument("contrast threshold must be finite and non-negative");
    const double minimum_contrast=std::max(0.6*contrast,2.5*stage.noise_sigma);
    std::unordered_map<int,image::GrayImage> downsample_cache;
    std::size_t alive=0;
    for(auto& point:stage.candidates){
        if(!point.alive)continue;
        bool accepted=false;
        if(point.kind==PointKind::line){
            const int factor=std::max(1,point.downsample);
            auto measured=measure_profile(
                grayscale,point.x,point.y,point.normal_x,point.normal_y,
                point.sigma,point.polarity,
                factor>1?0.5*factor+0.75:0.75);
            bool haze=false;
            if(factor>1){
                auto found=downsample_cache.find(factor);
                if(found==downsample_cache.end())
                    found=downsample_cache.emplace(factor,image::box_down(grayscale,factor).image).first;
                const auto& reduced=found->second;
                const double half=(factor-1)*0.5;
                const auto coarse=measure_profile(
                    reduced,(point.x-half)/factor,(point.y-half)/factor,
                    point.normal_x,point.normal_y,point.sigma/factor,
                    point.polarity);
                std::optional<ProfileMeasurement> scaled;
                if(coarse){
                    scaled=ProfileMeasurement{
                        coarse->offset*factor,
                        coarse->area*factor,
                        coarse->contrast,
                        coarse->variance*factor*factor
                    };
                }
                const double width=scaled&&scaled->contrast>0.0
                    ?scaled->area/scaled->contrast:0.0;
                const double body=scaled?body_contrast(
                    grayscale,point.x+scaled->offset*point.normal_x,
                    point.y+scaled->offset*point.normal_y,
                    point.normal_x,point.normal_y,width,point.polarity):0.0;
                const double center=scaled?body_contrast(
                    grayscale,point.x+scaled->offset*point.normal_x,
                    point.y+scaled->offset*point.normal_y,
                    point.normal_x,point.normal_y,width,point.polarity,0.15):0.0;
                if(!scaled||body<std::max(0.5*minimum_contrast,0.4*scaled->contrast)||
                   center<0.15*scaled->contrast){
                    measured.reset();
                    haze=scaled.has_value();
                }else if(!(measured&&measured->area>=0.7*scaled->area)){
                    measured=scaled;
                }
            }

            // Detect multiple parallel strokes separated by a narrow paper gap.
            if(measured&&measured->contrast>0.0&&
               measured->area/measured->contrast>=3.0){
                const double width=measured->area/measured->contrast;
                const double cx=point.x+measured->offset*point.normal_x;
                const double cy=point.y+measured->offset*point.normal_y;
                const double plus=image::bilinear(grayscale,
                    cx+point.normal_x*(width*0.5+1.5),
                    cy+point.normal_y*(width*0.5+1.5));
                const double minus=image::bilinear(grayscale,
                    cx-point.normal_x*(width*0.5+1.5),
                    cy-point.normal_y*(width*0.5+1.5));
                const double paper=point.polarity>=0?std::max(plus,minus):std::min(plus,minus);
                const auto ink_fraction=[&](double offset){
                    const double value=image::bilinear(grayscale,
                        cx+point.normal_x*offset,cy+point.normal_y*offset);
                    return (point.polarity>=0?paper-value:value-paper)/measured->contrast;
                };
                bool seen_ink=false,in_gap=false;
                int gaps=0;
                for(double offset=-width*0.5+0.5;offset<=width*0.5-0.5+1e-9;offset+=0.5){
                    const double value=ink_fraction(offset);
                    if(value>=0.6){if(in_gap)++gaps;seen_ink=true;in_gap=false;}
                    else if(value<0.3&&seen_ink)in_gap=true;
                }
                point.striped=point.striped||gaps>=1;
            }

            // Fine-scale offset convergence: a nearby center-of-mass should converge to the ridge.
            if(measured&&factor==1&&std::abs(measured->offset)>0.75&&
               std::abs(measured->offset)<=1.6&&measured->contrast>=minimum_contrast){
                const double x=point.x+measured->offset*point.normal_x;
                const double y=point.y+measured->offset*point.normal_y;
                const auto second=measure_profile(grayscale,x,y,point.normal_x,point.normal_y,
                                                  point.sigma,point.polarity);
                if(second&&std::abs(second->offset)<=0.3){
                    measured=ProfileMeasurement{
                        measured->offset+second->offset,second->area,second->contrast,
                        second->variance
                    };
                    point.centered=true;
                }
            }
            const double width=measured&&measured->contrast>0.0
                ?measured->area/measured->contrast:0.0;
            const bool centered=measured&&(point.centered||
                std::abs(measured->offset)<=std::max({0.75,0.6*point.downsample,
                    factor>1?0.3*width:0.0}));
            if(measured&&measured->contrast>=minimum_contrast&&centered&&
               width>=0.3*point.sigma-0.3){
                point.x+=measured->offset*point.normal_x;
                point.y+=measured->offset*point.normal_y;
                if(!std::isfinite(point.x)||!std::isfinite(point.y)||
                   point.x<0.0||point.y<0.0||
                   point.x>grayscale.width-1||point.y>grayscale.height-1){
                    point.validation_reason=4;
                    point.validated=true;
                    point.alive=false;
                    continue;
                }
                point.profile_area=measured->area;
                point.profile_contrast=measured->contrast;
                point.profile_variance=measured->variance;
                point.width=width;
                point.centered=true;
                accepted=true;
            }else{
                point.validation_reason=!measured?(haze?2:1):
                    measured->contrast<minimum_contrast?3:
                    !centered?4:5;
                if(measured)point.profile_contrast=measured->contrast;
            }
        }else{
            const auto measured=measure_blob(grayscale,point.x,point.y,point.sigma,point.polarity);
            if(measured&&measured->contrast>=minimum_contrast&&
               std::hypot(measured->x-point.x,measured->y-point.y)<=
                   std::max(1.5,0.75*point.sigma)){
                point.x=measured->x;point.y=measured->y;
                point.profile_area=measured->area;
                point.profile_contrast=measured->contrast;
                point.width=2.0*std::sqrt(std::max(0.0,measured->area/3.14159265358979323846));
                accepted=true;
            }else{
                point.validation_reason=measured&&measured->contrast<minimum_contrast?3:6;
                if(measured)point.profile_contrast=measured->contrast;
            }
        }
        point.validated=true;
        point.alive=accepted;
        if(accepted){
            point.pixel_index=static_cast<std::size_t>(std::max(0,
                static_cast<int>(std::floor(point.y+0.5))))*
                static_cast<std::size_t>(grayscale.width)+
                static_cast<std::size_t>(std::max(0,static_cast<int>(std::floor(point.x+0.5))));
            ++alive;
        }
    }

    // Estimate image blur from fine-scale line profiles after validating candidates.
    std::vector<double> blur_samples;
    for(const auto& point:stage.candidates){
        if(point.alive&&point.kind==PointKind::line&&point.downsample==1&&
           point.profile_variance>0.0&&point.profile_contrast>0.0){
            const double width=point.profile_area/point.profile_contrast;
            blur_samples.push_back(point.profile_variance-width*width/12.0);
        }
    }
    if(blur_samples.size()>=50){
        const double median_blur=sample_percentile(std::move(blur_samples),0.5)-0.25;
        stage.psf=std::sqrt(std::max(0.0,median_blur));
    }
    stage.alive_points=alive;
    stage.validated=true;
    stage.postprocessed=false;
    return alive;
}


std::size_t suppress_candidates(DetectionStageResult& stage,bool inner_detail) {
    auto& points=stage.candidates;
    const std::size_t count=points.size();
    std::array<std::unordered_map<std::uint64_t,std::size_t>,2> maps;
    std::vector<std::uint8_t> duplicate_dead(count,0);
    const auto key=[](int x,int y){
        return (static_cast<std::uint64_t>(static_cast<std::uint32_t>(x))<<32) |
                static_cast<std::uint32_t>(y);
    };
    for(std::size_t i=0;i<count;++i){
        auto& point=points[i];
        if(!point.alive)continue;
        const int x=static_cast<int>(std::lround(point.x));
        const int y=static_cast<int>(std::lround(point.y));
        const int layer=point.coarse_layer?1:0;
        const auto k=key(x,y);
        const auto found=maps[layer].find(k);
        if(found==maps[layer].end()) maps[layer][k]=i;
        else if(point.strength>points[found->second].strength){
            duplicate_dead[found->second]=1;
            maps[layer][k]=i;
        }else duplicate_dead[i]=1;
    }

    constexpr double kDeg=3.14159265358979323846/180.0;
    const double cos20=std::cos(20.0*kDeg);
    const double cos25=std::cos(25.0*kDeg);
    const double cos30=std::cos(30.0*kDeg);
    std::vector<double> robust_width(count,0.0);
    for(std::size_t i=0;i<count;++i){
        const auto& p=points[i];
        if(!p.alive||p.kind!=PointKind::line||p.profile_contrast<=0.0)continue;
        double width=p.width>0.0?p.width:p.profile_area/p.profile_contrast;
        const int cx=static_cast<int>(std::lround(p.x));
        const int cy=static_cast<int>(std::lround(p.y));
        const int radius=static_cast<int>(std::ceil(std::max(2.0,2.5*p.sigma)));
        const auto& layer_map=maps[p.coarse_layer?1:0];
        for(int y=cy-radius;y<=cy+radius;++y){
            for(int x=cx-radius;x<=cx+radius;++x){
                    const auto found=layer_map.find(key(x,y));
                    if(found==layer_map.end())continue;
                    const std::size_t j=found->second;
                    if(j==i||!points[j].alive||points[j].profile_contrast<=0.0)continue;
                    const auto& q=points[j];
                    const double dot=std::abs(q.normal_x*p.normal_x+q.normal_y*p.normal_y);
                    if(dot<cos20)continue;
                    const double dx=q.x-p.x,dy=q.y-p.y;
                    if(std::abs(dx*p.normal_x+dy*p.normal_y)>
                       std::max(0.75,0.3*p.sigma))continue;
                    const double candidate_width=q.width>0.0?q.width:q.profile_area/q.profile_contrast;
                    width=std::min(width,candidate_width);
            }
        }
        robust_width[i]=width;
    }

    std::vector<std::size_t> order;
    order.reserve(count);
    for(std::size_t i=0;i<count;++i)order.push_back(i);
    std::stable_sort(order.begin(),order.end(),[&](std::size_t a,std::size_t b){
        return points[a].strength>points[b].strength;
    });
    std::vector<std::uint8_t> dead(count,0);
    for(std::size_t i=0;i<count;++i)
        if(!points[i].alive||duplicate_dead[i])dead[i]=1;
    const auto each_nearby=[&](int cx,int cy,int radius,const auto& visitor){
        for(int y=cy-radius;y<=cy+radius;++y){
            for(int x=cx-radius;x<=cx+radius;++x){
                for(const auto& layer_map:maps){
                    const auto found=layer_map.find(key(x,y));
                    if(found!=layer_map.end())visitor(found->second);
                }
            }
        }
    };

    for(const std::size_t i:order){
        if(dead[i])continue;
        const auto& p=points[i];
        const double sx=p.x,sy=p.y,s=p.sigma,strength=p.strength;
        const int cx=static_cast<int>(std::lround(sx));
        const int cy=static_cast<int>(std::lround(sy));
        if(p.kind==PointKind::isolated_blob){
            const double core=1.2*s+1.0,radial=6.0*s+2.0;
            const int radius=static_cast<int>(std::ceil(radial));
            each_nearby(cx,cy,radius,[&](std::size_t j){
                if(j==i||dead[j]||points[j].strength>=strength||
                   points[j].polarity!=p.polarity)return;
                const double dx=points[j].x-sx,dy=points[j].y-sy;
                const double distance=std::hypot(dx,dy);
                if(distance<=core){dead[j]=1;return;}
                const double reach=1.5*std::hypot(points[j].sigma,s)+1.0;
                if(distance>std::min(radial,reach)||points[j].kind!=PointKind::line)return;
                const double cross=distance>0.0
                    ?std::abs(-points[j].normal_y*dx+points[j].normal_x*dy)/distance:0.0;
                if(cross>cos25)dead[j]=1;
            });
        }else{
            const double measured=robust_width[i];
            const double scale_half=1.2*s+0.5;
            const double real_half=measured>0.0
                ?std::min(scale_half,0.5*measured+0.25):scale_half;
            const double half=inner_detail?scale_half:real_half;
            const double along=std::max(1.0,0.75*p.downsample);
            const int radius=static_cast<int>(std::ceil(std::max(half,along)+0.5));
            each_nearby(cx,cy,radius,[&](std::size_t j){
                if(j==i||dead[j])return;
                const auto& q=points[j];
                if(q.sigma>s)return;
                if(p.striped&&q.downsample==1)return;
                const double alignment=std::abs(q.normal_x*p.normal_x+q.normal_y*p.normal_y);
                if(q.strength>=strength&&
                   (!inner_detail||q.strength>=2.5*strength||q.sigma>0.5*s||alignment<cos30))
                    return;
                const double dx=q.x-sx,dy=q.y-sy;
                const double normal_distance=std::abs(dx*p.normal_x+dy*p.normal_y);
                const double tangent_distance=std::abs(-dx*p.normal_y+dy*p.normal_x);
                const double limit=alignment>=cos30?half:real_half;
                if(normal_distance>=(q.strength>=strength?0.0:0.75)&&
                   normal_distance<=limit&&tangent_distance<=along)dead[j]=1;
            });
        }
    }

    std::size_t alive=0;
    for(std::size_t i=0;i<count;++i){
        if(dead[i]){
            points[i].alive=false;
            if(points[i].validation_reason==0)points[i].validation_reason=7;
        }else if(points[i].striped&&points[i].alive){
            points[i].alive=false;
            points[i].validation_reason=8;
        }else if(points[i].alive)++alive;
    }
    stage.alive_points=alive;
    stage.postprocessed=true;
    return alive;
}


LinkedChains link_candidates(const DetectionStageResult& stage,const LinkOptions& options) {
    const auto& points=stage.candidates;
    const std::size_t count=points.size();
    if(!(options.threshold_low>=0.0)||!(options.threshold_high>=0.0)||
       !(options.noise_low>=0.0)||!(options.noise_high>=0.0)||
       !(options.max_turn_degrees>=0.0&&options.max_turn_degrees<90.0))
        throw std::invalid_argument("invalid chain-linking thresholds or turn angle");

    LinkedChains result;
    result.used.assign(count,0);
    std::array<std::unordered_map<std::uint64_t,std::size_t>,2> maps;
    const auto key=[](int x,int y){
        return (static_cast<std::uint64_t>(static_cast<std::uint32_t>(x))<<32) |
                static_cast<std::uint32_t>(y);
    };
    for(std::size_t i=0;i<count;++i){
        const auto& p=points[i];
        if(!p.alive)continue;
        result.max_downsample=std::max(result.max_downsample,p.downsample);
        const int x=static_cast<int>(std::lround(p.x));
        const int y=static_cast<int>(std::lround(p.y));
        auto& layer=maps[p.coarse_layer?1:0];
        const auto k=key(x,y);
        const auto found=layer.find(k);
        if(found==layer.end())layer[k]=i;
        else if(p.strength>points[found->second].strength){
            result.used[found->second]=2;
            layer[k]=i;
        }else result.used[i]=2;
    }

    const double cos_turn=std::cos(options.max_turn_degrees*3.14159265358979323846/180.0);
    const double cos15=std::cos(15.0*3.14159265358979323846/180.0);
    const auto low_of=[&](std::size_t i){
        return std::max(options.threshold_low,options.noise_low*points[i].noise);
    };
    const auto high_of=[&](std::size_t i){
        return std::max(options.threshold_high,options.noise_high*points[i].noise);
    };
    const auto width_of=[&](std::size_t i){
        const auto& p=points[i];
        return p.profile_contrast>0.0
            ?p.profile_area/p.profile_contrast
            :p.width>0.0?p.width:1.0;
    };
    for(const auto& p:points)result.max_downsample=std::max(result.max_downsample,p.downsample);

    std::vector<std::size_t> seeds;
    for(std::size_t i=0;i<count;++i)
        if(points[i].alive&&points[i].kind==PointKind::line&&
           points[i].strength>=high_of(i))seeds.push_back(i);
    std::stable_sort(seeds.begin(),seeds.end(),[&](std::size_t a,std::size_t b){
        return points[a].strength>points[b].strength;
    });

    struct FitLine { double mx,my,ux,uy; };
    const auto follow=[&](std::size_t seed,int sign)->std::vector<std::size_t>{
        std::vector<std::size_t> output;
        std::size_t current=seed;
        double dx=-points[seed].normal_y*sign;
        double dy= points[seed].normal_x*sign;
        double widen=1.0;
        std::vector<double> width_history{width_of(seed)};
        std::vector<double> contrast_history{points[seed].profile_contrast};
        double width_run=width_history.front();
        double contrast_run=contrast_history.front();
        std::vector<double> hx{points[seed].x},hy{points[seed].y};
        std::optional<FitLine> line_fit;

        const auto refit=[&](){
            line_fit.reset();
            const std::size_t n=hx.size();
            if(n<8)return;
            double mx=0.0,my=0.0;
            for(std::size_t k=0;k<n;++k){mx+=hx[k];my+=hy[k];}
            mx/=n;my/=n;
            double sxx=0.0,syy=0.0,sxy=0.0;
            for(std::size_t k=0;k<n;++k){
                const double a=hx[k]-mx,b=hy[k]-my;
                sxx+=a*a;syy+=b*b;sxy+=a*b;
            }
            const double theta=0.5*std::atan2(2.0*sxy,sxx-syy);
            const double ux=std::cos(theta),uy=std::sin(theta);
            double squared=0.0;
            for(std::size_t k=0;k<n;++k){
                const double dv=-(hx[k]-mx)*uy+(hy[k]-my)*ux;
                squared+=dv*dv;
            }
            const double span=std::hypot(hx.back()-hx.front(),hy.back()-hy.front());
            if(span>=4.0*std::max(width_run,1.0)&&
               std::sqrt(squared/static_cast<double>(n))<0.08+0.03*width_run)
                line_fit=FitLine{mx,my,ux,uy};
        };

        // A chain cannot consume more than the number of candidates; this also guards malformed cycles.
        for(std::size_t guard=0;guard<count;++guard){
            const auto& cur=points[current];
            const double radius=(1.2*cur.downsample+1.5)*widen;
            const int R=static_cast<int>(std::ceil(radius));
            const int cx=static_cast<int>(std::lround(cur.x));
            const int cy=static_cast<int>(std::lround(cur.y));
            const double lateral_tolerance=std::max(0.8,0.5*width_of(current));
            std::size_t best=count;
            double best_cost=std::numeric_limits<double>::infinity();
            std::vector<std::pair<std::size_t,double>> seen;
            for(int y=cy-R;y<=cy+R;++y){
                for(int x=cx-R;x<=cx+R;++x){
                    for(const auto& layer:maps){
                        const auto found=layer.find(key(x,y));
                        if(found==layer.end())continue;
                        const std::size_t q_index=found->second;
                        const auto& q=points[q_index];
                        if(q_index==current||q.kind!=PointKind::line||result.used[q_index]==2)continue;
                        if(q.polarity!=cur.polarity||q.strength<low_of(q_index))continue;
                        const double vx=q.x-cur.x,vy=q.y-cur.y;
                        const double distance=std::hypot(vx,vy);
                        if(distance>radius)continue;
                        double alignment=-q.normal_y*dx+q.normal_x*dy;
                        if(options.edge_mode){if(alignment<=0.0)continue;}
                        else alignment=std::abs(alignment);
                        const double projection=vx*dx+vy*dy;
                        const double lateral=std::abs(-vx*dy+vy*dx);
                        if(result.used[q_index]==0&&alignment>cos15&&lateral<lateral_tolerance)
                            seen.emplace_back(q_index,projection);
                        if(alignment<cos_turn||distance<1e-3||projection/distance<0.5)continue;
                        if(widen>1.0&&
                           (q.downsample<=cur.downsample||
                            distance>1.2*q.downsample+1.5))continue;
                        if(!options.edge_mode){
                            const double width=width_of(q_index);
                            if(width>1.8*width_run+0.6||width<0.55*width_run-0.3)continue;
                            if(contrast_run>0.0&&q.profile_contrast>0.0&&
                               (q.profile_contrast<0.5*contrast_run||
                                q.profile_contrast>2.0*contrast_run+0.05))continue;
                        }
                        if(line_fit){
                            const double deviation=std::abs(
                                -(q.x-line_fit->mx)*line_fit->uy+
                                 (q.y-line_fit->my)*line_fit->ux);
                            if(deviation>std::max(0.6,0.3*width_run))continue;
                        }
                        const double cost=distance+2.5*lateral+6.0*(1.0-alignment);
                        if(cost<best_cost){best_cost=cost;best=q_index;}
                    }
                }
            }

            const double best_projection=best<count
                ?(points[best].x-cur.x)*dx+(points[best].y-cur.y)*dy:0.6;
            for(const auto& candidate:seen){
                if(candidate.first!=best&&candidate.second>-0.6&&
                   candidate.second<best_projection+0.4&&result.used[candidate.first]==0)
                    result.used[candidate.first]=2;
            }
            if(best==count&&widen==1.0&&result.max_downsample>1){
                widen=std::min(2.5,
                    (1.2*result.max_downsample+1.5)/(1.2*cur.downsample+1.5));
                if(widen>1.05)continue;
            }
            widen=1.0;
            if(best==count||result.used[best]==1)break;
            result.used[best]=1;
            output.push_back(best);

            width_history.push_back(width_of(best));
            if(width_history.size()>15)width_history.erase(width_history.begin());
            width_run=sample_median(width_history);
            if(points[best].profile_contrast>0.0){
                contrast_history.push_back(points[best].profile_contrast);
                if(contrast_history.size()>15)contrast_history.erase(contrast_history.begin());
                contrast_run=sample_median(contrast_history);
            }
            hx.push_back(points[best].x);hy.push_back(points[best].y);
            while(hx.size()>3&&std::hypot(hx.back()-hx.front(),hy.back()-hy.front())>
                  8.0*std::max(width_run,1.0)){
                hx.erase(hx.begin());hy.erase(hy.begin());
            }
            refit();
            double tx=-points[best].normal_y;
            double ty= points[best].normal_x;
            if(tx*dx+ty*dy<0.0){tx=-tx;ty=-ty;}
            double sx=0.55*dx+0.45*tx,sy=0.55*dy+0.45*ty;
            const double norm=std::hypot(sx,sy);
            if(norm>0.0){dx=sx/norm;dy=sy/norm;}
            current=best;
        }
        return output;
    };

    for(const auto seed:seeds){
        if(result.used[seed])continue;
        result.used[seed]=1;
        auto forward=follow(seed,1);
        auto backward=follow(seed,-1);
        std::reverse(backward.begin(),backward.end());
        std::vector<std::size_t> chain;
        chain.reserve(backward.size()+1+forward.size());
        chain.insert(chain.end(),backward.begin(),backward.end());
        chain.push_back(seed);
        chain.insert(chain.end(),forward.begin(),forward.end());
        result.chains.push_back(std::move(chain));
    }
    return result;
}


namespace {
double chain_length(const StrokeChain& chain) {
    double length=0.0;
    for(std::size_t i=1;i<chain.points.size();++i)
        length+=std::hypot(chain.points[i].x-chain.points[i-1].x,
                           chain.points[i].y-chain.points[i-1].y);
    return length;
}
double chain_width(const StrokeChain& chain) {
    std::vector<double> widths;
    for(const auto& p:chain.points)if(p.width>0.0)widths.push_back(p.width);
    return widths.empty()?0.0:sample_median(std::move(widths));
}
double angle_between(double ax,double ay,double bx,double by) {
    const double al=std::hypot(ax,ay),bl=std::hypot(bx,by);
    if(!(al>0.0&&bl>0.0))return 3.14159265358979323846;
    const double dot=(ax*bx+ay*by)/(al*bl);
    return std::acos(std::max(-1.0,std::min(1.0,dot)));
}
struct BridgePoint2 { double x{0.0}, y{0.0}; };
BridgeEnd end_info(const StrokeChain& chain,std::size_t chain_index,int end) {
    BridgeEnd result;
    result.chain_index=chain_index;
    result.end=end;
    if(chain.points.empty())return result;
    const auto& points=chain.points;
    const std::size_t n=points.size();
    const auto& E=end==1?points.back():points.front();
    result.x=E.x;result.y=E.y;result.width=chain_width(chain);
    result.polarity=E.polarity;result.token_line=chain.token_line;
    result.total_length=chain_length(chain);
    if(n<2)return result;
    const double total=chain_length(chain);
    const double window_length=std::min(
        8.0*std::max(0.75*(E.sigma>0.0?E.sigma:1.0),0.75),
        std::max(2.0,0.7*total));
    std::vector<BridgePoint2> window{{E.x,E.y}};
    double accumulated=0.0;
    std::size_t index=end==1?n-1:0;
    BridgePoint2 previous{E.x,E.y};
    for(;;){
        if(end==1){
            if(index==0)break;
            --index;
        }else{
            if(index+1>=n)break;
            ++index;
        }
        const BridgePoint2 p{points[index].x,points[index].y};
        accumulated+=std::hypot(p.x-previous.x,p.y-previous.y);
        previous=p;window.push_back(p);
        if(accumulated>=window_length)break;
    }
    double mx=0.0,my=0.0;
    for(const auto& p:window){mx+=p.x;my+=p.y;}
    mx/=window.size();my/=window.size();
    double sxx=0.0,syy=0.0,sxy=0.0;
    for(const auto& p:window){
        const double x=p.x-mx,y=p.y-my;
        sxx+=x*x;syy+=y*y;sxy+=x*y;
    }
    const double theta=0.5*std::atan2(2.0*sxy,sxx-syy);
    double ux=std::cos(theta),uy=std::sin(theta);
    const BridgePoint2 far=window.back();
    if((E.x-far.x)*ux+(E.y-far.y)*uy<0.0){ux=-ux;uy=-uy;}
    const double span=std::hypot(E.x-far.x,E.y-far.y);
    if(span<1e-6)return result;
    const double projection=(E.x-mx)*ux+(E.y-my)*uy;
    result.x=mx+projection*ux;
    result.y=my+projection*uy;
    result.dx=ux;result.dy=uy;result.length=span;
    return result;
}
struct EndAlignment { double distance{0.0},score{0.0}; };
std::optional<EndAlignment> align_ends(const BridgeEnd& a,const BridgeEnd& b,
                                       double base_tolerance) {
    if(a.length==0.0||b.length==0.0)return std::nullopt;
    const double vx=b.x-a.x,vy=b.y-a.y,dist=std::hypot(vx,vy);
    const double tol_a=base_tolerance+std::atan2(1.0,a.length);
    const double tol_b=base_tolerance+std::atan2(1.0,b.length);
    const double parallel=angle_between(a.dx,a.dy,-b.dx,-b.dy);
    if(parallel>std::max(tol_a,tol_b))return std::nullopt;
    if(dist<1.0)return EndAlignment{dist,dist+parallel};
    const double lat_abs=0.5*std::max({1.0,a.width,b.width})+0.5;
    const double lat_a=std::abs(-vx*a.dy+vy*a.dx);
    const double lat_b=std::abs(-vx*b.dy+vy*b.dx);
    const double fwd_a=vx*a.dx+vy*a.dy;
    const double fwd_b=-(vx*b.dx+vy*b.dy);
    if(fwd_a < -lat_abs||fwd_b < -lat_abs)return std::nullopt;
    const bool short_a=a.length<4.0*std::max(a.width,1.0);
    const bool short_b=b.length<4.0*std::max(b.width,1.0);
    if(a.total_length<std::max(1.5,0.75*std::max(a.width,1.0))||
       b.total_length<std::max(1.5,0.75*std::max(b.width,1.0)))return std::nullopt;
    const double cap_lateral=3.0*std::max({a.width,b.width,1.0})+1.0;
    const auto lateral_ok=[&](double lateral,double tolerance){
        return lateral<=std::max(lat_abs,std::min(dist*std::tan(tolerance),cap_lateral));
    };
    double lateral_mean=0.0;
    if(short_a&&short_b){
        double mx=a.dx-b.dx,my=a.dy-b.dy;
        const double magnitude=std::hypot(mx,my);
        if(magnitude>0.0){mx/=magnitude;my/=magnitude;}
        else {mx=-b.dy;my=b.dx;}
        lateral_mean=std::abs(-vx*my+vy*mx);
        if(lateral_mean>lat_abs)return std::nullopt;
    }else if(short_a){
        if(!lateral_ok(lat_b,tol_b))return std::nullopt;
    }else if(short_b){
        if(!lateral_ok(lat_a,tol_a))return std::nullopt;
    }else if(!lateral_ok(lat_a,tol_a)||!lateral_ok(lat_b,tol_b))return std::nullopt;
    const double score=dist+2.0*(short_a&&short_b?2.0*lateral_mean:
        (short_a?0.0:lat_a)+(short_b?0.0:lat_b))+parallel*dist;
    return EndAlignment{dist,score};
}
} // namespace

std::vector<StrokeChain> materialize_chains(const DetectionStageResult& stage,
                                            const LinkedChains& linked) {
    std::vector<StrokeChain> output;
    output.reserve(linked.chains.size());
    for(const auto& indices:linked.chains){
        StrokeChain chain;
        chain.points.reserve(indices.size());
        for(const auto index:indices){
            if(index>=stage.candidates.size())continue;
            const auto& p=stage.candidates[index];
            chain.points.push_back({p.x,p.y,p.normal_x,p.normal_y,p.strength,p.sigma,
                p.width,p.profile_area,p.profile_contrast,p.polarity,p.downsample,false,false});
        }
        if(chain.points.size()>=2)output.push_back(std::move(chain));
    }
    return output;
}

\n

BridgeResult bridge_chains(const std::vector<StrokeChain>& input,const BridgeOptions& options) {
    if(!(options.gap_ratio>=0.0)||!std::isfinite(options.gap_ratio)||
       !(options.gap_angle_degrees>=0.0&&options.gap_angle_degrees<90.0)||
       options.max_passes<1)
        throw std::invalid_argument("invalid bridge gap, angle, or pass count");
    BridgeResult result;
    result.chains=input;
    if(options.gap_ratio<=0.0)return result;
    auto& live=result.chains;
    const double base_tolerance=options.gap_angle_degrees*
    // Join regular dotted-line fragments only through reciprocal nearest-neighbor
    // endpoint matches. White gaps are never treated as generic occlusions.
    if(options.dotted&&live.size()>=3&&options.gap_ratio>0.0){
        struct DashItem {
            std::size_t chain{0};
            double length{0.0},width{0.0},cx{0.0},cy{0.0};
            std::array<BridgeEnd,2> ends;
        };
        std::vector<DashItem> items;
        for(std::size_t ci=0;ci<live.size();++ci){
            const auto& chain=live[ci];
            if(chain.closed||chain.token_line||chain.points.size()<2)continue;
            const double length=chain_length(chain);
            const double width=chain_width(chain);
            if(!(length>0.0&&width>0.0))continue;
            double mx=0.0,my=0.0;
            for(const auto& p:chain.points){mx+=p.x;my+=p.y;}
            mx/=chain.points.size();my/=chain.points.size();
            // Straightness from the PCA major axis, matching tolS(length,width).
            double sxx=0.0,syy=0.0,sxy=0.0;
            for(const auto& p:chain.points){
                const double dx=p.x-mx,dy=p.y-my;
                sxx+=dx*dx;syy+=dy*dy;sxy+=dx*dy;
            }
            const double theta=0.5*std::atan2(2.0*sxy,sxx-syy);
            const double ux=std::cos(theta),uy=std::sin(theta);
            double max_dev=0.0;
            for(const auto& p:chain.points)
                max_dev=std::max(max_dev,std::abs(-(p.x-mx)*uy+(p.y-my)*ux));
            const double tolerance=std::max(1.0,options.straight_tolerance*width)+0.005*length;
            if(max_dev>tolerance)continue;
            DashItem item;
            item.chain=ci;item.length=length;item.width=width;item.cx=mx;item.cy=my;
            item.ends[0]=end_info(chain,ci,0);
            item.ends[1]=end_info(chain,ci,1);
            items.push_back(std::move(item));
        }
        if(items.size()>=3){
            const double typical_width=sample_median([&]{
                std::vector<double> w;for(const auto& item:items)w.push_back(item.width);return w;
            }());
            const double cell=std::max(4.0,options.gap_ratio*std::max(typical_width,1.0));
            std::map<std::pair<int,int>,std::vector<std::pair<std::size_t,int>>> grid;
            for(std::size_t k=0;k<items.size();++k){
                for(int end=0;end<2;++end){
                    const auto& e=items[k].ends[static_cast<std::size_t>(end)];
                    grid[{static_cast<int>(std::floor(e.x/cell)),
                          static_cast<int>(std::floor(e.y/cell))}].push_back({k,end});
                }
            }
            struct DashBest {std::size_t item{0};int end{0};double score{0.0},gap{0.0};};
            std::map<std::pair<std::size_t,int>,DashBest> best;
            for(std::size_t k=0;k<items.size();++k){
                for(int end=0;end<2;++end){
                    const auto& a=items[k].ends[static_cast<std::size_t>(end)];
                    const int gx=static_cast<int>(std::floor(a.x/cell));
                    const int gy=static_cast<int>(std::floor(a.y/cell));
                    const int reach=std::max(1,static_cast<int>(std::ceil(
                        2.2*options.gap_ratio*std::max(items[k].width,1.0)/cell)));
                    std::optional<DashBest> selected;
                    for(int yy=gy-reach;yy<=gy+reach;++yy){
                        for(int xx=gx-reach;xx<=gx+reach;++xx){
                            const auto found=grid.find({xx,yy});
                            if(found==grid.end())continue;
                            for(const auto candidate:found->second){
                                const std::size_t k2=candidate.first;
                                const int e2=candidate.second;
                                if(k2==k)continue;
                                const auto& item2=items[k2];
                                const auto& b=item2.ends[static_cast<std::size_t>(e2)];
                                if(a.polarity!=b.polarity||!(items[k].width>0&&item2.width>0))continue;
                                if(std::max(items[k].width,item2.width)>
                                   1.35*std::min(items[k].width,item2.width)+0.3)continue;
                                const auto alignment=align_ends(a,b,base_tolerance);
                                if(!alignment)continue;
                                const double distance=std::hypot(item2.ends[static_cast<std::size_t>(e2)].x-a.x,
                                                                 item2.ends[static_cast<std::size_t>(e2)].y-a.y);
                                const double max_width=std::max(items[k].width,item2.width);
                                const double min_length=std::min(items[k].length,item2.length);
                                if(distance>options.gap_ratio*std::max(std::min(items[k].width,item2.width),1.0))continue;
                                if(std::max(0.0,distance-max_width-1.0)>
                                   2.0*std::max(max_width+1.0,min_length))continue;
                                if(options.covered&&options.covered(a,b))continue;
                                if(options.free_end&&!(options.free_end(a)&&options.free_end(b)))continue;
                                const double center_gap=std::hypot(item2.cx-items[k].cx,item2.cy-items[k].cy);
                                const DashBest proposal{k2,e2,alignment->score,center_gap};
                                if(!selected||proposal.score<selected->score)selected=proposal;
                            }
                        }
                    }
                    if(selected)best[{k,end}]=*selected;
                }
            }
            // Only reciprocal nearest-neighbor endpoint choices form a dotted pattern.
            std::map<std::pair<std::size_t,int>,DashBest> reciprocal;
            for(const auto& entry:best){
                const auto back=best.find({entry.second.item,entry.second.end});
                if(back!=best.end()&&back->second.item==entry.first.first&&
                   back->second.end==entry.first.second)
                    reciprocal.emplace(entry.first,entry.second);
            }
            best=std::move(reciprocal);
            struct DashNode {std::size_t item;int out_end;};
            std::vector<std::uint8_t> seen(items.size(),0),consumed(live.size(),0);
            std::vector<StrokeChain> dashed_chains;
            for(std::size_t start=0;start<items.size();++start){
                if(seen[start])continue;
                const int degree=static_cast<int>(best.count({start,0})+best.count({start,1}));
                if(degree==2)continue;
                std::vector<DashNode> sequence;
                std::vector<double> gaps;
                std::size_t current=start;
                const auto link0=best.count({start,0})!=0;
                int incoming=degree==1?(link0?1:0):0;
                for(std::size_t guard=0;guard<items.size()&&!seen[current];++guard){
                    seen[current]=1;
                    const int outgoing=1-incoming;
                    sequence.push_back({current,outgoing});
                    const auto found=best.find({current,outgoing});
                    if(found==best.end())break;
                    gaps.push_back(found->second.gap);
                    current=found->second.item;
                    incoming=found->second.end;
                }
                if(sequence.size()<3)continue;
                std::vector<double> lengths;
                for(const auto& node:sequence)lengths.push_back(items[node.item].length);
                const double median_length=sample_median(lengths);
                const double median_gap=sample_median(gaps);
                std::vector<bool> length_ok,length_gap_ok;
                for(const double length:lengths)
                    length_ok.push_back(std::abs(length-median_length)<=0.5*median_length);
                for(const double gap:gaps)
                    length_gap_ok.push_back(std::abs(gap-median_gap)<=std::max(1.0,0.35*median_gap));
                std::vector<DashNode> run;
                const auto flush=[&](){
                    if(run.size()>=3){
                        StrokeChain dashed;
                        dashed.dashed=true;
                        dashed.closed=false;
                        for(std::size_t j=0;j<run.size();++j){
                            const auto& source=live[items[run[j].item].chain];
                            std::vector<ChainSample> points=source.points;
                            if(run[j].out_end==0)std::reverse(points.begin(),points.end());
                            if(j>0&&!points.empty())points.front().gap=true;
                            dashed.points.insert(dashed.points.end(),points.begin(),points.end());
                            consumed[items[run[j].item].chain]=1;
                        }
                        dashed_chains.push_back(std::move(dashed));
                    }
                    run.clear();
                };
                for(std::size_t j=0;j<sequence.size();++j){
                    if(!length_ok[j]){flush();continue;}
                    if(j>0&&!length_gap_ok[j-1])flush();
                    run.push_back(sequence[j]);
                }
                flush();
            }
            if(!dashed_chains.empty()){
                std::vector<StrokeChain> survivors;
                survivors.reserve(live.size()+dashed_chains.size());
                for(std::size_t i=0;i<live.size();++i)
                    if(!consumed[i])survivors.push_back(std::move(live[i]));
                for(auto& chain:dashed_chains)survivors.push_back(std::move(chain));
                live=std::move(survivors);
                result.joined_dash_chains=dashed_chains.size();
            }
        }
    }

        3.14159265358979323846/180.0;
    const auto gap_of=[&](double width){return options.gap_ratio*std::max(width,1.0);};

    const auto compatible=[&](const BridgeEnd& a,const BridgeEnd& b,
                              const StrokeChain& ca,const StrokeChain& cb){
        if(options.edge_mode){
            const auto& pa=ca.points[a.end==1?ca.points.size()-1:0];
            const auto& pb=cb.points[b.end==1?cb.points.size()-1:0];
            return pa.normal_x*pb.normal_x+pa.normal_y*pb.normal_y>
                std::cos(45.0*3.14159265358979323846/180.0);
        }
        if(a.polarity!=b.polarity)return false;
        if(a.token_line!=b.token_line)return true;
        if(a.total_length<4.0*std::max(a.width,1.0)&&
           b.total_length<4.0*std::max(b.width,1.0))return true;
        if(a.width>0.0&&b.width>0.0&&
           std::max(a.width,b.width)/std::min(a.width,b.width)>2.2)return false;
        return true;
    };

    const auto legacy_white=[&](const BridgeEnd& a,const BridgeEnd& b,double distance,
                                double minimum_length,double max_width){
        if(!options.covered)return true;
        if(minimum_length>=4.0*gap_of(max_width))return true;
        if(options.turns_away&&!a.token_line&&!b.token_line&&distance>2.0){
            const double dx=(b.x-a.x)/distance,dy=(b.y-a.y)/distance;
            if(options.turns_away(a,dx,dy)||options.turns_away(b,-dx,-dy))return false;
        }
        if(minimum_length+max_width<3.0*max_width&&!(a.token_line||b.token_line))return false;
        if(!(a.token_line||b.token_line)&&a.width>0.0&&b.width>0.0&&
           std::max(a.width,b.width)>1.35*std::min(a.width,b.width)+0.3)return false;
        return std::max(0.0,distance-max_width-1.0)<=
            std::max(max_width+1.0,0.9*minimum_length);
    };
    const auto white_ok=[&](const BridgeEnd& a,const BridgeEnd& b,double distance){
        const double minimum_length=std::min(a.total_length,b.total_length);
        const double max_width=std::max({a.width,b.width,1.0});
        const auto blob=[&](const BridgeEnd& e){
            return !e.token_line&&e.width>2.0&&
                   e.total_length+e.width<2.5*e.width;
        };
        if(blob(a)||blob(b))return false;
        if(distance<=std::max(1.0,0.5*max_width))return true;
        if(options.covered&&options.covered(a,b))
            return distance<=gap_of(std::min(a.width>0.0?a.width:1.0,
                                              b.width>0.0?b.width:1.0));
        if(options.covered_only)return false;
        const bool dotted=a.token_line||b.token_line;
        if(!dotted&&!options.bridge_white&&!options.edge_mode)return false;
        return legacy_white(a,b,distance,minimum_length,max_width);
    };

    std::vector<std::uint8_t> fresh(live.size(),1);
    std::size_t total=0;
    for(int pass=0;pass<options.max_passes;++pass){
        std::vector<BridgeEnd> ends;
        std::vector<double> chain_lengths(live.size(),0.0);
        for(std::size_t i=0;i<live.size();++i){
            chain_lengths[i]=chain_length(live[i]);
            if(live[i].closed||live[i].points.size()<2)continue;
            for(int end=0;end<2;++end){
                auto info=end_info(live[i],i,end);
                ends.push_back(info);
            }
        }
        if(ends.size()<2)break;
        const auto gap_limit=[&](const BridgeEnd& a,const BridgeEnd& b){
            const double gap=gap_of(std::max(a.width,b.width));
            return std::max(gap,std::min(3.0*gap,
                0.25*std::min(chain_lengths[a.chain_index],chain_lengths[b.chain_index])));
        };
        const double typical_width=[&](){
            std::vector<double> widths;
            for(const auto& e:ends)widths.push_back(e.width);
            return sample_median(std::move(widths));
        }();
        const double cell=std::max(4.0,3.0*gap_of(typical_width));
        std::map<std::pair<int,int>,std::vector<std::size_t>> grid;
        for(std::size_t k=0;k<ends.size();++k){
            const int gx=static_cast<int>(std::floor(ends[k].x/cell));
            const int gy=static_cast<int>(std::floor(ends[k].y/cell));
            grid[{gx,gy}].push_back(k);
        }
        struct Candidate {std::size_t a,b;double score;};
        std::vector<Candidate> candidates;
        const auto is_fresh=[&](const BridgeEnd& e){
            return pass==0||fresh[e.chain_index]!=0;
        };
        for(std::size_t k0=0;k0<ends.size();++k0){
            const auto& a=ends[k0];
            if(!is_fresh(a))continue;
            const int gx=static_cast<int>(std::floor(a.x/cell));
            const int gy=static_cast<int>(std::floor(a.y/cell));
            const int reach=static_cast<int>(std::ceil(
                3.0*gap_of(2.2*std::max(a.width,1.0))/cell));
            for(int yy=gy-reach;yy<=gy+reach;++yy){
                for(int xx=gx-reach;xx<=gx+reach;++xx){
                    const auto found=grid.find({xx,yy});
                    if(found==grid.end())continue;
                    for(const auto k1:found->second){
                        if(k1==k0||(k1<k0&&is_fresh(ends[k1])))continue;
                        const std::size_t ia=std::min(k0,k1),ib=std::max(k0,k1);
                        const auto& ea=ends[ia];const auto& eb=ends[ib];
                        if(ea.chain_index==eb.chain_index&&
                           chain_lengths[ea.chain_index]<3.0*gap_of(ea.width))continue;
                        if(ea.length==0.0||eb.length==0.0)continue;
                        const double distance=std::hypot(eb.x-ea.x,eb.y-ea.y);
                        if(distance>gap_limit(ea,eb))continue;
                        if(!compatible(ea,eb,live[ea.chain_index],live[eb.chain_index]))continue;
                        const auto alignment=align_ends(ea,eb,base_tolerance);
                        if(!alignment||!white_ok(ea,eb,distance))continue;
                        candidates.push_back({ia,ib,alignment->score});
                    }
                }
            }
        }
        std::stable_sort(candidates.begin(),candidates.end(),
            [](const Candidate& a,const Candidate& b){return a.score<b.score;});
        std::vector<std::uint8_t> end_used(ends.size(),0),chain_touched(live.size(),0);
        std::vector<std::uint8_t> consumed(live.size(),0);
        std::vector<StrokeChain> next;
        std::size_t merged=0;
        for(const auto& candidate:candidates){
            const auto& a=ends[candidate.a];
            const auto& b=ends[candidate.b];
            const std::size_t ia=a.chain_index,ib=b.chain_index;
            if(end_used[candidate.a]||end_used[candidate.b]||
               chain_touched[ia]||chain_touched[ib])continue;
            end_used[candidate.a]=end_used[candidate.b]=1;
            chain_touched[ia]=chain_touched[ib]=1;
            if(ia==ib){
                live[ia].closed=true;
                live[ia].gap_close=true;
                ++merged;
                ++result.closed_loops;
                continue;
            }
            const auto& A=live[ia];
            const auto& B=live[ib];
            StrokeChain joined;
            joined.points.reserve(A.points.size()+B.points.size()+1);
            if(a.end==1){
                joined.points.insert(joined.points.end(),A.points.begin(),A.points.end());
            }else{
                joined.points.insert(joined.points.end(),A.points.rbegin(),A.points.rend());
            }
            std::vector<ChainSample> pb;
            if(b.end==0)pb=B.points;
            else pb.assign(B.points.rbegin(),B.points.rend());
            if(!pb.empty()){
                pb.front().gap=true;
                joined.points.insert(joined.points.end(),pb.begin(),pb.end());
            }
            joined.closed=false;
            joined.dashed=A.dashed&&B.dashed;
            joined.token_line=A.token_line&&B.token_line;
            next.push_back(std::move(joined));
            consumed[ia]=consumed[ib]=1;
            ++merged;
        }
        if(merged==0)break;
        std::vector<StrokeChain> survivors;
        survivors.reserve(live.size()+next.size());
        for(std::size_t i=0;i<live.size();++i)
            if(!consumed[i])survivors.push_back(std::move(live[i]));
        for(auto& chain:next)survivors.push_back(std::move(chain));
        live=std::move(survivors);
        fresh.assign(live.size(),0);
        for(std::size_t i=live.size()-next.size();i<live.size();++i)fresh[i]=1;
        result.joined_gaps+=merged;
        total+=merged;
    }
    (void)total;
    return result;
}


PipelineResult detect_pipeline(const image::GrayImage& grayscale,const PipelineOptions& options) {
    PipelineResult result;
    result.prepared=prepare_image(grayscale,options.prepare);

    DetectionStageOptions scan=options.scan;
    scan.min_width=result.prepared.working_min_width;
    scan.max_width=result.prepared.working_max_width;
    scan.edge_sigma=result.prepared.working_edge_sigma;
    scan.contrast=options.prepare.contrast;
    result.stage=scan_stage(result.prepared.gray,scan);
    if(options.validate)
        validate_candidates(result.prepared.gray,result.stage,scan.contrast);
    if(options.suppress)
        suppress_candidates(result.stage,scan.inner_detail);
    result.linked=link_candidates(result.stage,options.link);
    result.chains=materialize_chains(result.stage,result.linked);
    result.bridged=bridge_chains(result.chains,options.bridge);

    // All published geometry returns to original-image coordinates. The raw candidate
    // stage remains in working coordinates and is accompanied by PreparedImage metadata.
    const double sx=result.prepared.scale_x;
    const double sy=result.prepared.scale_y;
    const auto restore=[&](StrokeChain& chain){
        for(auto& point:chain.points){
            point.x*=sx;point.y*=sy;
            const double nx=point.normal_x*sx,ny=point.normal_y*sy;
            const double norm=std::hypot(nx,ny);
            if(norm>0.0){point.normal_x=nx/norm;point.normal_y=ny/norm;}
            const double normal_scale=norm>0.0?norm:result.prepared.scale;
            point.width*=normal_scale;
            point.sigma*=normal_scale;
            point.area*=normal_scale;
        }
    };
    for(auto& chain:result.chains)restore(chain);
    for(auto& chain:result.bridged.chains)restore(chain);
    return result;
}

} // namespace bete::lines
