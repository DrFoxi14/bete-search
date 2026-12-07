#pragma once

#include "bete/inspect.hpp"

#include <array>
#include <optional>
#include <string>
#include <utility>
#include <vector>

namespace bete::relations {

constexpr double kPi = 3.141592653589793238462643383279502884;
constexpr double kDeg = kPi / 180.0;

struct Point2 { double x{0.0}, y{0.0}; };
struct Segment2 { Point2 a, b; };

struct InputLine {
    std::string id;
    std::string type;             // "straight", "edge", etc.
    std::optional<Segment2> segment;
    std::vector<Point2> points;
    double length{0.0};
    double thickness{0.0};
    bool closed{false};
};

struct Defaults {
    double row_angle{3.0};
    double staff_equidistance{0.2};
    double staff_cover{0.6};
    double staff_min_length{8.0};
    double stem_angle{10.0};
    std::array<double,2> stem_length{{1.8,11.0}};
    double stem_thickness{0.35};
    std::array<double,2> head_minor{{0.45,1.5}};
    std::array<double,2> head_major{{0.7,2.3}};
    std::array<double,2> head_area{{0.2,2.8}};
    double head_reach{0.35};
    double beam_thickness{0.25};
    double beam_vs_stem{2.0};
    double beam_angle{35.0};
    double beam_reach{0.6};
    double bar_reach{0.35};
    double accidental_tolerance{0.4};
    double accidental_reach{4.0};
    double key_zone{12.0};
    double head_zone{6.0};
    double clef_zone{3.5};
    double chord_length{4.0};
    double bar_thickness{0.3};
    double bar_group{0.9};
};

struct StaffRow {
    double a{0.0}, b{0.0};        // local equation V = a + b*U
    std::vector<std::string> line_ids;
    double thickness{0.0};
    double cover{0.0};
    double u0{0.0}, u1{0.0};
};

struct Staff {
    std::array<StaffRow,5> rows;
    double step{0.0};
    double thickness{0.0};
    double u0{0.0}, u1{0.0};
    double slope{0.0};
};

struct Frame {
    double theta{0.0};            // dominant line direction in radians
    std::optional<double> staff_theta;
    double step{0.0};
    int sign{1};                  // +1 = original axis direction, -1 = reversed time axis
    std::string orientation{"undetermined"};
    Point2 d{1.0,0.0}, n{0.0,1.0};
};

struct Projection {
    std::size_t staff{0};
    double u{0.0}, v{0.0};
};

struct Shape {
    double cx{0.0}, cy{0.0};
    double a{0.0}, b{0.0};       // semiaxes, a >= b
    double axis{0.0};             // axial angle in image coordinates, radians [0, pi)
};

double median(std::vector<double> values);
std::optional<Segment2> ends_of(const InputLine& line);
std::optional<double> axial(const InputLine& line);
double angular_difference(double a, double b);
double distance_to_segment(double x,double y,double ax,double ay,double bx,double by);
double union_length(std::vector<std::array<double,2>> intervals);

double dominant_direction(const std::vector<InputLine>& lines);
std::vector<Staff> find_staves(const std::vector<InputLine>& lines,
                               double theta,
                               const Defaults& options = {});
double staff_pos_prov(const Staff& staff,double U,double V);
std::optional<Projection> project_point(const Frame& frame,
                                        const std::vector<Staff>& staves,
                                        double x,double y,
                                        std::optional<std::size_t> staff_id = std::nullopt);

class Projector {
public:
    Projector(Frame frame,std::vector<Staff> staves)
        : frame_(std::move(frame)),staves_(std::move(staves)) {}
    std::optional<Projection> operator()(double x,double y,
        std::optional<std::size_t> staff_id = std::nullopt) const;
private:
    Frame frame_;
    std::vector<Staff> staves_;
};
Projector make_projector(Frame frame,std::vector<Staff> staves);
std::optional<Shape> shape_of(const inspect::Mass& mass);

struct GeometryResult {
    Frame frame;
    std::vector<Staff> staves;
};

GeometryResult analyze_staff_geometry(const std::vector<InputLine>& lines,
                                      const Defaults& options = {});

} // namespace bete::relations
