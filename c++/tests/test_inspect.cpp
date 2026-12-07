#include "bete/inspect.hpp"

#include <cassert>
#include <cmath>
#include <iostream>
#include <vector>

using bete::inspect::Point2;
using bete::inspect::fit_ellipse;

namespace {
constexpr double kPi = 3.141592653589793238462643383279502884;

void test_rotated_ellipse_with_outliers() {
    constexpr double cx = 83.25, cy = 47.75, a = 16.0, b = 6.0;
    constexpr double image_theta = -27.0 * kPi / 180.0;
    const double c = std::cos(image_theta), s = std::sin(image_theta);
    std::vector<Point2> points;
    for (int i = 0; i < 180; ++i) {
        const double t = 2.0 * kPi * i / 180.0;
        const double x = a * std::cos(t), y = b * std::sin(t);
        points.push_back({cx + x * c - y * s, cy + x * s + y * c});
    }
    // A small number of gross outliers should be removed by the MAD refit.
    points.push_back({cx + 45.0, cy - 35.0});
    points.push_back({cx - 37.0, cy + 40.0});
    points.push_back({cx + 50.0, cy + 15.0});
    points.push_back({cx - 42.0, cy - 28.0});

    const auto fit = fit_ellipse(points);
    assert(fit.has_value());
    assert(std::abs(fit->cx - cx) < 0.1);
    assert(std::abs(fit->cy - cy) < 0.1);
    assert(std::abs(fit->a - a) < 0.1);
    assert(std::abs(fit->b - b) < 0.1);
    assert(std::abs(fit->angle_degrees - 27.0) < 0.1);
    assert(fit->used < fit->total);
    assert(fit->total == points.size());
}

void test_degenerate_points_rejected() {
    std::vector<Point2> line;
    for (int i = 0; i < 20; ++i) line.push_back({static_cast<double>(i), 2.0 * i + 1.0});
    assert(!fit_ellipse(line).has_value());
    assert(!fit_ellipse({{0,0},{1,0},{0,1},{1,1},{2,2}}).has_value());
}


void test_residual_mass_components() {
    bete::image::GrayImage image(120, 90, 0.97f);
    for (int y = 18; y < 58; ++y)
        for (int x = 14; x < 42; ++x) image.at(x,y) = 0.04f;
    for (int y = 20; y < 60; ++y)
        for (int x = 72; x < 100; ++x) image.at(x,y) = 0.04f;

    const auto masses = bete::inspect::inspect_masses(image, {});
    assert(masses.size() == 2);
    assert(masses[0].x < masses[1].x);
    assert(std::abs(masses[0].x - 27.5) < 1.0);
    assert(std::abs(masses[0].y - 37.5) < 1.0);
    assert(masses[0].area > 900.0);
    assert(masses[0].bbox[0] == 14 && masses[0].bbox[2] == 41);
    assert(masses[0].bbox[1] == 18 && masses[0].bbox[3] == 57);
    assert(masses[0].solidity.has_value() && *masses[0].solidity > 0.8);
    assert(!masses[0].hollow);
}

void test_hollow_residual_mass() {
    bete::image::GrayImage image(100, 100, 0.97f);
    for (int y = 0; y < image.height; ++y) {
        for (int x = 0; x < image.width; ++x) {
            const double r = std::hypot(x - 50.0, y - 50.0);
            if (r >= 9.0 && r <= 17.0) image.at(x,y) = 0.04f;
        }
    }
    const auto masses = bete::inspect::inspect_masses(image, {});
    assert(masses.size() == 1);
    assert(masses.front().hole_area > 100.0);
    assert(masses.front().hollow);
    assert(masses.front().fill < 0.9);
}

} // namespace

int main() {
    test_rotated_ellipse_with_outliers();
    test_degenerate_points_rejected();
    test_residual_mass_components();
    test_hollow_residual_mass();
    std::cout << "Bete inspect ellipse tests defined and executed.\n";
    return 0;
}
