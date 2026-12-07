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

} // namespace

int main() {
    test_rotated_ellipse_with_outliers();
    test_degenerate_points_rejected();
    std::cout << "Bete inspect ellipse tests defined and executed.\n";
    return 0;
}
