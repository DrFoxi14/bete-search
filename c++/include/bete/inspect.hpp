#pragma once

#include "bete/image.hpp"

#include <array>
#include <cstddef>
#include <optional>
#include <string>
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

struct DetectedLine {
    std::string id;
    std::vector<Point2> points;
    double thickness{0.0};
    double length{0.0};
    bool closed{false};
    std::vector<bool> gap_flags;
};

struct InspectOptions {
    int polarity{1}; // +1 = dark ink; -1 = light ink
    double contrast{0.08};
    double waist{0.75};
    double hollow_fraction{0.1};
    double min_minor{2.0};
    double attach{1.5};
    double end_radius{4.0};
    double core_fraction{0.45};
    double rim_fraction{0.7};
    double center_empty{0.5};
};

struct MomentEllipse {
    double a{0.0}, b{0.0}, angle_degrees{0.0};
};

struct Mass {
    double x{0.0}, y{0.0};
    double area{0.0};
    double inscribed{0.0};
    MomentEllipse moments;
    std::optional<EllipseFit> ellipse;
    std::optional<EllipseFit> hole_ellipse;
    double hole_area{0.0};
    double fill{1.0};
    bool hollow{false};
    std::optional<double> center_ratio;
    std::optional<double> solidity;
    bool center_empty{false};
    std::array<int, 4> bbox{{0,0,0,0}}; // x0, y0, x1, y1
    std::vector<std::size_t> pixel_indices;
};

// Direct Cartesian least-squares ellipse fit (Halir-Flusser / Fitzgibbon).
// The robust wrapper performs up to two MAD-based outlier-removal/refit passes.
// Returns nullopt for degenerate, collinear, or insufficient point sets.
std::optional<EllipseFit> fit_ellipse(const std::vector<Point2>& points,
                                      double pixel_floor = 1.0);

// Global residual-ink analysis. Lines explain nearby pixels but are never modified.
// A later PreparedInspector API will expose the same result to local endpoint/region queries.
struct AlongMass {
    Mass mass;
    double arc_position{0.0};
    double fraction{0.0};
    std::string side;
    double signed_offset{0.0};
    double contact_distance{0.0};
    std::array<double,2> arc_span{{0.0,0.0}};
    Point2 center;
};

struct EndInspection {
    std::string line_id;
    int end{0};
    double x{0.0}, y{0.0};
    double dx{0.0}, dy{0.0};
    std::optional<Mass> mass;
    std::optional<double> mass_distance;
    double radius{0.0};
};

std::vector<Mass> inspect_masses(const image::GrayImage& grayscale,
                                 const std::vector<DetectedLine>& lines,
                                 const InspectOptions& options = {});
std::vector<Mass> inspect_region(const image::GrayImage& grayscale,
                                 const std::vector<DetectedLine>& lines,
                                 double x, double y, double radius,
                                 const InspectOptions& options = {},
                                 const std::string& exclude_line_id = {},
                                 const std::vector<std::string>& keep_line_ids = {});
std::optional<EndInspection> inspect_end(const image::GrayImage& grayscale,
                                         const std::vector<DetectedLine>& lines,
                                         const std::string& line_id,
                                         int end,
                                         const InspectOptions& options = {});
std::vector<AlongMass> inspect_along(const image::GrayImage& grayscale,
                                     const std::vector<DetectedLine>& lines,
                                     const std::string& line_id,
                                     const InspectOptions& options = {});

struct InspectResult {
    std::vector<Mass> masses;
    std::vector<EndInspection> ends;
};

class PreparedInspector {
public:
    PreparedInspector(image::GrayImage grayscale,
                      std::vector<DetectedLine> lines,
                      InspectOptions options = {});
    const std::vector<Mass>& masses() const;
    const std::vector<EndInspection>& ends() const;
    std::vector<Mass> inspect_region(double x,double y,double radius,
                                     const std::string& exclude_line_id = {},
                                     const std::vector<std::string>& keep_line_ids = {}) const;
    std::optional<EndInspection> inspect_end(const std::string& line_id,int end) const;
    std::vector<AlongMass> inspect_along(const std::string& line_id) const;

private:
    image::GrayImage grayscale_;
    std::vector<DetectedLine> lines_;
    InspectOptions options_;
    mutable std::optional<std::vector<Mass>> masses_cache_;
    mutable std::optional<std::vector<EndInspection>> ends_cache_;
};

PreparedInspector prepare(image::GrayImage grayscale,
                          std::vector<DetectedLine> lines,
                          InspectOptions options = {});
InspectResult inspect(const image::GrayImage& grayscale,
                      const std::vector<DetectedLine>& lines,
                      const InspectOptions& options = {});

} // namespace bete::inspect
