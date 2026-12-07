#pragma once

#include <optional>
#include <vector>

namespace bete::inspect {

struct Point2 {
    double x{0.0};
    double y{0.0};
};

struct EllipseFit {
    double cx{0.0};
    double cy{0.0};
    double a{0.0};                 // semi-major axis, in pixels
    double b{0.0};                 // semi-minor axis, in pixels
    double angle_degrees{0.0};     // major-axis angle, y-up convention, [0, 180)
    double rms{0.0};               // RMS Sampson distance, in pixels
    std::size_t used{0};
    std::size_t total{0};
};

// Direct Cartesian least-squares ellipse fit (Halir-Flusser / Fitzgibbon).
// The robust wrapper performs up to two MAD-based outlier-removal/refit passes.
// Returns nullopt for degenerate, collinear, or insufficient point sets.
std::optional<EllipseFit> fit_ellipse(const std::vector<Point2>& points,
                                      double pixel_floor = 1.0);

} // namespace bete::inspect
