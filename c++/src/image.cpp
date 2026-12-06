#include "bete/image.hpp"

#include <algorithm>
#include <cmath>
#include <stdexcept>
#include <utility>

namespace bete::image {
namespace {

void require_image(const GrayImage& image) {
    if (image.width <= 0 || image.height <= 0 ||
        image.pixels.size() != static_cast<std::size_t>(image.width) * static_cast<std::size_t>(image.height)) {
        throw std::invalid_argument("invalid grayscale image dimensions or buffer size");
    }
}

float clamp01(double value) {
    return static_cast<float>(std::max(0.0, std::min(1.0, value)));
}

double erf_approx(double x) {
    const double sign = x < 0.0 ? -1.0 : 1.0;
    x = std::abs(x);
    const double t = 1.0 / (1.0 + 0.3275911 * x);
    const double y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t
        - 0.284496736) * t + 0.254829592) * t * std::exp(-x * x);
    return sign * y;
}

double normal_cdf(double x) {
    return 0.5 * (1.0 + erf_approx(x / std::sqrt(2.0)));
}

double normal_pdf(double x) {
    static const double inv_sqrt_2pi = 1.0 / std::sqrt(2.0 * std::acos(-1.0));
    return std::exp(-0.5 * x * x) * inv_sqrt_2pi;
}

int clamp_index(int index, int upper_exclusive) {
    return std::max(0, std::min(upper_exclusive - 1, index));
}

} // namespace

GrayImage::GrayImage(int w, int h, float initial) : width(w), height(h) {
    if (w <= 0 || h <= 0) throw std::invalid_argument("image dimensions must be positive");
    pixels.assign(static_cast<std::size_t>(w) * static_cast<std::size_t>(h), initial);
}

bool GrayImage::valid() const noexcept {
    return width > 0 && height > 0 &&
        pixels.size() == static_cast<std::size_t>(width) * static_cast<std::size_t>(height);
}

float& GrayImage::at(int x, int y) {
    if (x < 0 || y < 0 || x >= width || y >= height) throw std::out_of_range("pixel coordinate out of range");
    return pixels[static_cast<std::size_t>(y) * static_cast<std::size_t>(width) + static_cast<std::size_t>(x)];
}

float GrayImage::at(int x, int y) const {
    if (x < 0 || y < 0 || x >= width || y >= height) throw std::out_of_range("pixel coordinate out of range");
    return pixels[static_cast<std::size_t>(y) * static_cast<std::size_t>(width) + static_cast<std::size_t>(x)];
}

GrayImage to_gray(const std::vector<std::uint8_t>& rgba, int width, int height) {
    if (width <= 0 || height <= 0) throw std::invalid_argument("image dimensions must be positive");
    const auto pixel_count = static_cast<std::size_t>(width) * static_cast<std::size_t>(height);
    if (rgba.size() != pixel_count * 4U) throw std::invalid_argument("RGBA buffer must contain four bytes per pixel");

    GrayImage gray(width, height);
    for (std::size_t i = 0; i < pixel_count; ++i) {
        const std::size_t j = i * 4U;
        const double alpha = static_cast<double>(rgba[j + 3]) / 255.0;
        const double luminance = (0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]) / 255.0;
        gray.pixels[i] = clamp01(luminance * alpha + (1.0 - alpha));
    }
    return gray;
}

GrayImage resample_area(const GrayImage& source, int target_width, int target_height) {
    require_image(source);
    if (target_width <= 0 || target_height <= 0) throw std::invalid_argument("target dimensions must be positive");

    const double scale_x = static_cast<double>(source.width) / target_width;
    const double scale_y = static_cast<double>(source.height) / target_height;
    GrayImage output(target_width, target_height, 0.0f);

    for (int target_y = 0; target_y < target_height; ++target_y) {
        const double y0 = target_y * scale_y;
        const double y1 = (target_y + 1) * scale_y;
        const int first_y = static_cast<int>(std::floor(y0));
        const int last_y = static_cast<int>(std::ceil(y1));
        for (int target_x = 0; target_x < target_width; ++target_x) {
            const double x0 = target_x * scale_x;
            const double x1 = (target_x + 1) * scale_x;
            const int first_x = static_cast<int>(std::floor(x0));
            const int last_x = static_cast<int>(std::ceil(x1));
            double sum = 0.0;
            for (int sy = first_y; sy < last_y && sy < source.height; ++sy) {
                const double overlap_y = std::max(0.0, std::min(y1, sy + 1.0) - std::max(y0, static_cast<double>(sy)));
                if (overlap_y <= 0.0) continue;
                for (int sx = first_x; sx < last_x && sx < source.width; ++sx) {
                    const double overlap_x = std::max(0.0, std::min(x1, sx + 1.0) - std::max(x0, static_cast<double>(sx)));
                    if (overlap_x <= 0.0) continue;
                    sum += source.at(sx, sy) * overlap_x * overlap_y;
                }
            }
            output.at(target_x, target_y) = clamp01(sum / (scale_x * scale_y));
        }
    }
    return output;
}

DownsampledImage box_down(const GrayImage& source, int factor) {
    require_image(source);
    if (factor <= 0) throw std::invalid_argument("downsample factor must be positive");
    const int width = (source.width + factor - 1) / factor;
    const int height = (source.height + factor - 1) / factor;
    GrayImage output(width, height, 0.0f);
    for (int y = 0; y < height; ++y) {
        const int y0 = y * factor;
        const int y1 = std::min(source.height, y0 + factor);
        for (int x = 0; x < width; ++x) {
            const int x0 = x * factor;
            const int x1 = std::min(source.width, x0 + factor);
            double sum = 0.0;
            for (int sy = y0; sy < y1; ++sy)
                for (int sx = x0; sx < x1; ++sx) sum += source.at(sx, sy);
            const int area = (x1 - x0) * (y1 - y0);
            output.at(x, y) = static_cast<float>(sum / area);
        }
    }
    return {std::move(output), factor};
}

float bilinear(const GrayImage& image, double x, double y) {
    require_image(image);
    x = std::max(0.0, std::min(static_cast<double>(image.width - 1), x));
    y = std::max(0.0, std::min(static_cast<double>(image.height - 1), y));
    const int x0 = static_cast<int>(std::floor(x));
    const int y0 = static_cast<int>(std::floor(y));
    const int x1 = std::min(image.width - 1, x0 + 1);
    const int y1 = std::min(image.height - 1, y0 + 1);
    const double fx = x - x0;
    const double fy = y - y0;
    const double top = image.at(x0, y0) * (1.0 - fx) + image.at(x1, y0) * fx;
    const double bottom = image.at(x0, y1) * (1.0 - fx) + image.at(x1, y1) * fx;
    return clamp01(top * (1.0 - fy) + bottom * fy);
}

GaussianKernels make_gaussian_kernels(double sigma) {
    if (!(sigma > 0.0) || !std::isfinite(sigma)) throw std::invalid_argument("sigma must be finite and positive");
    const int radius = std::max(2, static_cast<int>(std::ceil(3.5 * sigma + 0.5)));
    const int size = 2 * radius + 1;
    GaussianKernels kernels;
    kernels.radius = radius;
    kernels.smooth.resize(static_cast<std::size_t>(size));
    kernels.derivative1.resize(static_cast<std::size_t>(size));
    kernels.derivative2.resize(static_cast<std::size_t>(size));

    const auto density = [sigma](double u) { return normal_pdf(u / sigma) / sigma; };
    const auto density_derivative = [sigma, &density](double u) { return (-u / (sigma * sigma)) * density(u); };
    double smooth_sum = 0.0;
    for (int i = 0; i < size; ++i) {
        const double x = i - radius;
        kernels.smooth[static_cast<std::size_t>(i)] = static_cast<float>(normal_cdf((x + 0.5) / sigma) - normal_cdf((x - 0.5) / sigma));
        kernels.derivative1[static_cast<std::size_t>(i)] = static_cast<float>(density(x - 0.5) - density(x + 0.5));
        kernels.derivative2[static_cast<std::size_t>(i)] = static_cast<float>(density_derivative(x + 0.5) - density_derivative(x - 0.5));
        smooth_sum += kernels.smooth[static_cast<std::size_t>(i)];
    }
    for (auto& value : kernels.smooth) value = static_cast<float>(value / smooth_sum);

    double first_moment = 0.0;
    for (int i = 0; i < size; ++i) first_moment += (i - radius) * kernels.derivative1[static_cast<std::size_t>(i)];
    if (std::abs(first_moment) < 1e-12) throw std::runtime_error("degenerate first derivative kernel");
    for (auto& value : kernels.derivative1) value = static_cast<float>(value / first_moment);

    double second_sum = 0.0;
    for (const auto value : kernels.derivative2) second_sum += value;
    double second_moment = 0.0;
    for (int i = 0; i < size; ++i) {
        const auto index = static_cast<std::size_t>(i);
        kernels.derivative2[index] = static_cast<float>(kernels.derivative2[index] - second_sum * kernels.smooth[index]);
        const double x = i - radius;
        second_moment += x * x * kernels.derivative2[index];
    }
    if (std::abs(second_moment) < 1e-12) throw std::runtime_error("degenerate second derivative kernel");
    for (auto& value : kernels.derivative2) value = static_cast<float>(2.0 * value / second_moment);
    return kernels;
}

GrayImage convolve_x(const GrayImage& source, const std::vector<float>& kernel, int radius) {
    require_image(source);
    if (radius < 0 || kernel.size() != static_cast<std::size_t>(2 * radius + 1))
        throw std::invalid_argument("kernel size must equal 2*radius+1");
    GrayImage output(source.width, source.height, 0.0f);
    for (int y = 0; y < source.height; ++y) {
        for (int x = 0; x < source.width; ++x) {
            double sum = 0.0;
            for (int k = -radius; k <= radius; ++k)
                sum += source.at(clamp_index(x + k, source.width), y) * kernel[static_cast<std::size_t>(k + radius)];
            output.at(x, y) = static_cast<float>(sum);
        }
    }
    return output;
}

GrayImage convolve_y(const GrayImage& source, const std::vector<float>& kernel, int radius) {
    require_image(source);
    if (radius < 0 || kernel.size() != static_cast<std::size_t>(2 * radius + 1))
        throw std::invalid_argument("kernel size must equal 2*radius+1");
    GrayImage output(source.width, source.height, 0.0f);
    for (int y = 0; y < source.height; ++y) {
        for (int x = 0; x < source.width; ++x) {
            double sum = 0.0;
            for (int k = -radius; k <= radius; ++k)
                sum += source.at(x, clamp_index(y + k, source.height)) * kernel[static_cast<std::size_t>(k + radius)];
            output.at(x, y) = static_cast<float>(sum);
        }
    }
    return output;
}

} // namespace bete::image
