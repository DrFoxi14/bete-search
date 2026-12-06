#pragma once

#include "bete/image.hpp"

#include <cstddef>
#include <cstdint>
#include <optional>
#include <unordered_map>
#include <vector>

namespace bete::lines {

enum class PointKind : std::uint8_t { line = 0, isolated_blob = 1 };

struct RidgePoint {
    std::size_t pixel_index{0};
    double x{0.0};
    double y{0.0};
    double normal_x{0.0};
    double normal_y{0.0};
    double strength{0.0};
    double sigma{0.0};
    double noise{0.0};
    int downsample{1};
    int polarity{0};
    PointKind kind{PointKind::line};
    bool coarse_layer{false};
};

class RidgeAccumulator {
public:
    RidgeAccumulator(int width, int height);
    void put(double x, double y, double normal_x, double normal_y,
             double strength, double sigma, int downsample,
             int polarity, PointKind kind, double noise);
    std::vector<RidgePoint> collect(double min_strength = 0.0) const;
    int width() const noexcept { return width_; }
    int height() const noexcept { return height_; }

private:
    int width_;
    int height_;
    std::vector<std::optional<RidgePoint>> fine_;
    std::unordered_map<std::size_t, RidgePoint> coarse_;
};

std::vector<double> scale_list(double min_width, double max_width);
double kernel_noise_gain(const std::vector<float>& a, const std::vector<float>& b);

std::size_t scan_ridge_scale(const image::GrayImage& grayscale,
                             double sigma,
                             int polarity_mode,
                             double threshold_low,
                             RidgeAccumulator& accumulator,
                             double noise_sigma = 0.0,
                             double noise_low = 0.0);


// Canny-style edge maxima with parabolic sub-pixel correction (Devernay).
std::size_t scan_edges(const image::GrayImage& grayscale,
                       double sigma,
                       double threshold_low,
                       RidgeAccumulator& accumulator,
                       double noise_sigma = 0.0,
                       double noise_low = 0.0);

} // namespace bete::lines
