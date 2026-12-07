#include "bete/relations.hpp"

#include <cassert>
#include <cmath>
#include <iostream>

using namespace bete::relations;

namespace {
void test_dominant_direction() {
    std::vector<InputLine> lines;
    for(int y=10;y<=90;y+=20){
        InputLine line;
        line.id="h"+std::to_string(y);
        line.type="straight";
        line.segment=Segment2{{10.0,static_cast<double>(y)},{110.0,static_cast<double>(y)}};
        line.length=100.0;
        line.thickness=1.0;
        lines.push_back(line);
    }
    const double theta=dominant_direction(lines);
    assert(std::abs(theta)<0.01 || std::abs(theta-kPi)<0.01);
}

void test_five_line_staff_and_projection() {
    std::vector<InputLine> lines;
    for(int y=20;y<=60;y+=10){
        InputLine line;
        line.id="staff-"+std::to_string(y);
        line.type="straight";
        line.segment=Segment2{{10.0,static_cast<double>(y)},{110.0,static_cast<double>(y)}};
        line.length=100.0;
        line.thickness=1.0;
        lines.push_back(line);
    }
    const auto geometry=analyze_staff_geometry(lines);
    assert(geometry.staves.size()==1);
    const auto& staff=geometry.staves.front();
    assert(std::abs(staff.step-10.0)<0.1);
    assert(std::abs(staff.u0-10.0)<0.1);
    assert(std::abs(staff.u1-110.0)<0.1);
    assert(staff.rows[0].line_ids.size()==1);
    assert(staff.rows[4].line_ids.size()==1);

    const auto center=project_point(geometry.frame,geometry.staves,60.0,40.0,0);
    assert(center.has_value());
    assert(std::abs(center->u-5.0)<0.1);
    assert(std::abs(center->v)<0.1);
    const auto above=project_point(geometry.frame,geometry.staves,60.0,15.0,0);
    assert(above.has_value());
    assert(above->v < -2.0);
}

void test_rotated_staff_geometry() {
    std::vector<InputLine> lines;
    const double angle=17.0*kPi/180.0;
    const double dx=std::cos(angle),dy=std::sin(angle);
    const double nx=-dy,ny=dx;
    for(int row=0;row<5;++row){
        const double v=20.0+10.0*row;
        InputLine line;
        line.id="rot-"+std::to_string(row);
        line.type="straight";
        line.segment=Segment2{
            {10.0*dx+v*nx,10.0*dy+v*ny},
            {110.0*dx+v*nx,110.0*dy+v*ny}};
        line.length=100.0;line.thickness=1.0;
        lines.push_back(line);
    }
    const auto geometry=analyze_staff_geometry(lines);
    assert(geometry.staves.size()==1);
    assert(angular_difference(geometry.frame.theta,angle)<0.02);
}


void test_named_projector_and_mass_shape() {
    std::vector<InputLine> lines;
    for(int y=20;y<=60;y+=10){
        InputLine line;
        line.id="s"+std::to_string(y);
        line.type="straight";
        line.segment=Segment2{{10.0,static_cast<double>(y)},{110.0,static_cast<double>(y)}};
        line.length=100;line.thickness=1;
        lines.push_back(line);
    }
    const auto geometry=analyze_staff_geometry(lines);
    const auto projector=make_projector(geometry.frame,geometry.staves);
    const auto point=projector(60,40,0);
    assert(point.has_value() && std::abs(point->v)<1e-8);

    bete::inspect::Mass mass;
    mass.ellipse=bete::inspect::EllipseFit{10.0,20.0,5.0,3.0,45.0,0.1,100,100};
    const auto shape=shape_of(mass);
    assert(shape.has_value());
    assert(std::abs(shape->cx-10.0)<1e-9);
    assert(std::abs(shape->a-5.0)<1e-9);
    assert(std::abs(shape->b-3.0)<1e-9);
    assert(std::abs(shape->axis-3.0*kPi/4.0)<1e-8);
}

void test_axial_helpers() {
    assert(std::abs(angular_difference(0.01,kPi-0.01)-0.02)<1e-8);
    assert(std::abs(distance_to_segment(5,3,0,0,10,0)-3.0)<1e-9);
    assert(std::abs(union_length({{{0,10}},{{5,15}},{{20,22}}})-17.0)<1e-9);
}
} // namespace

int main() {
    test_dominant_direction();
    test_five_line_staff_and_projection();
    test_rotated_staff_geometry();
    test_named_projector_and_mass_shape();
    test_axial_helpers();
    std::cout << "Bete relations geometry tests defined and executed.\\n";
    return 0;
}
