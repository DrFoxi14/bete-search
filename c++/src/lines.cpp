#include "bete/lines.hpp"

#include "bete/image.hpp"

#include <algorithm>
#include <cmath>
#include <stdexcept>

namespace bete::lines {
namespace {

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
    const double noise_response = (sigma_squared * kernel_noise_gain(kernels.derivative2, kernels.smooth) / downsample) * noise_sigma;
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
                                    sigma, downsample, response.polarity, PointKind::line, noise_response);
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
                                sigma, downsample, response.polarity, PointKind::line, noise_response);
                ++accepted;
            } else {
                const double determinant = a * c - b * b;
                if (std::abs(determinant) < 1e-12) continue;
                const double dx = -(c * gx_image.pixels[index] - b * gy_image.pixels[index]) / determinant;
                const double dy = -(a * gy_image.pixels[index] - b * gx_image.pixels[index]) / determinant;
                if (!(dx > 0.5 || dx < -0.5 || dy > 0.5 || dy < -0.5)) {
                    accumulator.put((x + dx) * downsample + half, (y + dy) * downsample + half,
                                    response.normal_x, response.normal_y, response.strength,
                                    sigma, downsample, response.polarity, PointKind::isolated_blob, noise_response);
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
                                    sigma, downsample, response.polarity, PointKind::isolated_blob, noise_response);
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
    const double noise_response = sigma * kernel_noise_gain(kernels.derivative1, kernels.smooth) * noise_sigma;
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
                sigma * m, sigma, 1, 0, PointKind::line, noise_response);
            ++accepted;
        }
    }
    return accepted;
}

} // namespace bete::lines
