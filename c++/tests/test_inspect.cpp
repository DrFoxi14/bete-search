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


void test_local_region_and_endpoint_queries() {
    bete::image::GrayImage image(120, 90, 0.97f);
    // A solid mass attached to the endpoint of a separate detected line.
    for (int y = 39; y <= 51; ++y)
        for (int x = 36; x <= 52; ++x) image.at(x,y) = 0.04f;

    bete::inspect::DetectedLine line;
    line.id = "attached-line";
    line.points = {{18,45},{24,45},{30,45},{35,45}};
    line.thickness = 2.0;
    line.length = 17.0;
    const std::vector<bete::inspect::DetectedLine> lines{line};

    bete::inspect::InspectOptions options;
    const auto region = bete::inspect::inspect_region(image, lines, 35.0, 45.0, 12.0, options);
    assert(!region.empty());

    const auto end = bete::inspect::inspect_end(image, lines, "attached-line", 1, options);
    assert(end.has_value());
    assert(end->mass.has_value());
    assert(end->mass_distance.has_value());
    assert(*end->mass_distance <= line.thickness * 0.5 + options.attach + 0.01);
    assert(end->radius >= options.end_radius * line.thickness);
    assert(!bete::inspect::inspect_end(image, lines, "missing-line", 0, options).has_value());
}


void test_along_line_mass_measurements() {
    bete::image::GrayImage image(100, 100, 0.97f);
    for (int y = 33; y <= 47; ++y)
        for (int x = 32; x <= 45; ++x) image.at(x,y) = 0.04f;

    bete::inspect::DetectedLine line;
    line.id = "vertical-staff";
    line.points = {{30,10},{30,35},{30,60},{30,85}};
    line.thickness = 2.0;
    line.length = 75.0;
    const auto found = bete::inspect::inspect_along(image,{line},"vertical-staff");
    assert(!found.empty());
    const auto& item = found.front();
    assert(item.arc_position > 20.0 && item.arc_position < 60.0);
    assert(item.fraction > 0.0 && item.fraction < 1.0);
    assert(item.side == "left");
    assert(item.signed_offset > 0.0);
    assert(item.contact_distance <= 2.5);
    assert(item.arc_span[0] <= item.arc_span[1]);
    assert(item.mass.area > 100.0);
}


void test_prepared_inspector_api() {
    bete::image::GrayImage image(80, 60, 0.97f);
    for (int y = 16; y <= 39; ++y)
        for (int x = 20; x <= 47; ++x) image.at(x,y) = 0.04f;
    bete::inspect::DetectedLine line;
    line.id = "nearby-line";
    line.points = {{5,10},{15,10},{15,20}};
    line.thickness = 2.0;
    const auto prepared = bete::inspect::prepare(image,{line});
    const auto& first = prepared.masses();
    const auto& second = prepared.masses();
    assert(&first == &second);
    assert(first.size() == 1);
    const auto& ends = prepared.ends();
    assert(ends.size() == 2);
    assert(ends[0].line_id == "nearby-line" && ends[0].end == 0);
    const auto local = prepared.inspect_region(34,28,18);
    assert(!local.empty());
    const auto complete = bete::inspect::inspect(image,{line});
    assert(complete.masses.size() == 1);
    assert(complete.ends.size() == 2);
}

} // namespace

int main() {
    test_rotated_ellipse_with_outliers();
    test_degenerate_points_rejected();
    test_residual_mass_components();
    test_hollow_residual_mass();
    test_local_region_and_endpoint_queries();
    test_along_line_mass_measurements();
    test_prepared_inspector_api();
    std::cout << "Bete inspect ellipse tests defined and executed.\n";
    return 0;
}
