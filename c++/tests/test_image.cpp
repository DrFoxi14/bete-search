#include "bete/image.hpp"

#include <cassert>
#include <cmath>
#include <cstdint>
#include <iostream>
#include <stdexcept>
#include <vector>

using namespace bete::image;

namespace {
bool near(double a, double b, double tolerance = 1e-5) { return std::abs(a - b) <= tolerance; }

void test_to_gray_alpha() {
    const std::vector<std::uint8_t> rgba = {
        0,0,0,255,
        0,0,0,0,
        255,255,255,255,
        255,0,0,255
    };
    const auto image = to_gray(rgba, 2, 2);
    assert(near(image.at(0,0), 0.0));
    assert(near(image.at(1,0), 1.0));
    assert(near(image.at(0,1), 1.0));
    assert(near(image.at(1,1), 0.299));
}

void test_area_resampling() {
    GrayImage source(2,2,0.0f);
    source.pixels = {0.0f,1.0f,1.0f,0.0f};
    const auto reduced = resample_area(source,1,1);
    assert(near(reduced.at(0,0),0.5));
    const auto identity = resample_area(source,2,2);
    for (std::size_t i=0;i<source.pixels.size();++i) assert(near(identity.pixels[i],source.pixels[i]));
}

void test_box_down_edges() {
    GrayImage source(3,2,0.0f);
    source.pixels = {0.0f,0.0f,1.0f, 1.0f,1.0f,0.0f};
    const auto reduced = box_down(source,2);
    assert(reduced.image.width==2 && reduced.image.height==1);
    assert(near(reduced.image.at(0,0),0.5));
    assert(near(reduced.image.at(1,0),0.5));
}

void test_bilinear_and_edges() {
    GrayImage source(2,2,0.0f);
    source.pixels = {0.0f,1.0f,1.0f,0.0f};
    assert(near(bilinear(source,0.5,0.5),0.5));
    assert(near(bilinear(source,-10,0),0.0));
    assert(near(bilinear(source,10,10),0.0));
}

void test_gaussian_kernels_and_convolution() {
    const auto kernels = make_gaussian_kernels(1.0);
    assert(kernels.radius>=2);
    double sum=0.0, first=0.0, second=0.0;
    for(int i=-kernels.radius;i<=kernels.radius;++i){
        const auto j=static_cast<std::size_t>(i+kernels.radius);
        sum+=kernels.smooth[j];
        first+=i*kernels.derivative1[j];
        second+=i*i*kernels.derivative2[j];
    }
    assert(near(sum,1.0,1e-5));
    assert(near(first,1.0,1e-4));
    assert(near(second,2.0,1e-3));

    GrayImage constant(5,3,0.42f);
    const auto smoothed_x=convolve_x(constant,kernels.smooth,kernels.radius);
    const auto smoothed_y=convolve_y(smoothed_x,kernels.smooth,kernels.radius);
    for(const auto value:smoothed_y.pixels) assert(near(value,0.42,1e-5));
}

void test_invalid_inputs() {
    bool threw=false;
    try { (void)to_gray({0,0,0},1,1); } catch(const std::invalid_argument&) { threw=true; }
    assert(threw);
    threw=false;
    try { (void)make_gaussian_kernels(0.0); } catch(const std::invalid_argument&) { threw=true; }
    assert(threw);
}
}

int main() {
    test_to_gray_alpha();
    test_area_resampling();
    test_box_down_edges();
    test_bilinear_and_edges();
    test_gaussian_kernels_and_convolution();
    test_invalid_inputs();
    std::cout << "All Bete image processing tests passed.\n";
    return 0;
}
