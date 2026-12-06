#pragma once

#include <cstdint>
#include <vector>

namespace bete::image {

struct GrayImage {
    int width{0};
    int height{0};
    std::vector<float> pixels;

    GrayImage() = default;
    GrayImage(int w, int h, float initial = 1.0f);
    bool valid() const noexcept;
    float& at(int x, int y);
    float at(int x, int y) const;
};

struct DownsampledImage {
    GrayImage image;
    int factor{1};
};

struct GaussianKernels {
    int radius{0};
    std::vector<float> smooth;
    std::vector<float> derivative1;
    std::vector<float> derivative2;
};

GrayImage to_gray(const std::vector<std::uint8_t>& rgba, int width, int height);
GrayImage resample_area(const GrayImage& source, int target_width, int target_height);
DownsampledImage box_down(const GrayImage& source, int factor);
float bilinear(const GrayImage& image, double x, double y);
GaussianKernels make_gaussian_kernels(double sigma);
GrayImage convolve_x(const GrayImage& source, const std::vector<float>& kernel, int radius);
GrayImage convolve_y(const GrayImage& source, const std::vector<float>& kernel, int radius);

} // namespace bete::image
