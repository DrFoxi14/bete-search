#include "bete/lines.hpp"

#include <cassert>
#include <cmath>
#include <iostream>
#include <stdexcept>
#include <vector>

using namespace bete::image;
using namespace bete::lines;

namespace {
bool near(double a, double b, double tolerance) { return std::abs(a - b) <= tolerance; }

void test_scale_list() {
    const auto scales = scale_list(2.0, 6.0);
    assert(!scales.empty());
    assert(near(scales.front(),1.0,1e-9));
    for (std::size_t i=1;i<scales.size();++i) assert(scales[i] > scales[i-1]);
    bool threw=false;
    try { (void)scale_list(0.0,4.0); } catch(const std::invalid_argument&) { threw=true; }
    assert(threw);
}

void test_accumulator_layers() {
    RidgeAccumulator accumulator(12,10);
    accumulator.put(4.0,3.0,1.0,0.0,0.4,1.0,1,1,PointKind::line,0.01);
    accumulator.put(4.2,3.1,1.0,0.0,0.6,1.4,1,1,PointKind::line,0.01);
    accumulator.put(4.1,3.0,1.0,0.0,0.5,4.0,2,1,PointKind::line,0.02);
    const auto points=accumulator.collect(0.0);
    assert(points.size()==2);
    bool saw_coarse=false, saw_fine=false;
    for(const auto& p:points){
        if(p.coarse_layer){saw_coarse=true;assert(near(p.strength,0.5,1e-9));}
        else{saw_fine=true;assert(near(p.strength,0.6,1e-9));}
    }
    assert(saw_coarse&&saw_fine);
}

void test_synthetic_dark_ridge() {
    GrayImage image(80,60,1.0f);
    for(int y=8;y<52;++y){ image.at(39,y)=0.0f; image.at(40,y)=0.0f; }
    RidgeAccumulator accumulator(image.width,image.height);
    const auto accepted=scan_ridge_scale(image,1.0,1,0.001,accumulator);
    const auto points=accumulator.collect(0.001);
    assert(accepted>0);
    assert(points.size()>=20);
    double mean_x=0.0;
    std::size_t line_points=0;
    for(const auto& p:points){
        if(p.kind==PointKind::line && p.y>10 && p.y<49){ mean_x+=p.x; ++line_points; }
    }
    assert(line_points>=15);
    mean_x/=line_points;
    assert(near(mean_x,39.5,0.35));
}


void test_subpixel_edges() {
    GrayImage image(80,60,1.0f);
    for(int y=30;y<60;++y) for(int x=5;x<75;++x) image.at(x,y)=0.0f;
    RidgeAccumulator accumulator(image.width,image.height);
    const auto accepted=scan_edges(image,1.0,0.001,accumulator);
    const auto points=accumulator.collect(0.001);
    assert(accepted>0);
    assert(!points.empty());
    double mean_y=0.0;
    std::size_t count=0;
    for(const auto& p:points){
        if(p.x>8 && p.x<71){mean_y+=p.y;++count;}
    }
    assert(count>=30);
    mean_y/=count;
    assert(near(mean_y,29.5,0.4) || near(mean_y,30.5,0.4));
}


void test_noise_estimation_and_ink_model() {
    GrayImage dark_image(96, 96, 0.95f);
    for (int y = 8; y < 88; ++y) {
        dark_image.at(40, y) = 0.05f;
        dark_image.at(41, y) = 0.05f;
    }

    NoiseOptions dark_options;
    dark_options.polarity = 1;
    dark_options.tile = 16;
    const double dark_noise = estimate_noise(dark_image, dark_options);
    assert(dark_noise >= 0.0 && dark_noise < 0.01);

    const auto dark_model = build_ink_model(dark_image, dark_noise, 1, 16, 0.5);
    assert(dark_model.has_value());
    assert(dark_model->is_ink(40, 40));
    assert(dark_model->ink_at(40.0, 40.0) > 0.95);
    assert(dark_model->paper_at(20.0, 40.0) > 0.9);
    assert(dark_model->distance_to_paper(40, 40) > 0.0);

    GrayImage light_image(96, 96, 0.05f);
    for (int y = 8; y < 88; ++y) {
        light_image.at(40, y) = 0.95f;
        light_image.at(41, y) = 0.95f;
    }
    NoiseOptions automatic;
    automatic.tile = 16;
    const double light_noise = estimate_noise(light_image, automatic);
    assert(light_noise >= 0.0 && light_noise < 0.01);
    const auto light_model = build_ink_model(light_image, light_noise, -1, 16, 0.5);
    assert(light_model.has_value());
    assert(light_model->is_ink(40, 40));
    assert(light_model->ink_at(40.0, 40.0) > 0.95);

    GrayImage blank(96, 96, 0.95f);
    assert(!build_ink_model(blank, 0.0, 1, 16, 0.5).has_value());
}

void test_detector_guards() {
    GrayImage image(8,8,1.0f);
    RidgeAccumulator accumulator(8,8);
    bool threw=false;
    try { (void)scan_ridge_scale(image,0.0,1,0.01,accumulator); } catch(const std::invalid_argument&) { threw=true; }
    assert(threw);
    threw=false;
    try { RidgeAccumulator wrong(7,8); (void)scan_ridge_scale(image,1.0,1,0.01,wrong); } catch(const std::invalid_argument&) { threw=true; }
    assert(threw);
}
}

int main(){
    test_scale_list();
    test_accumulator_layers();
    test_synthetic_dark_ridge();
    test_subpixel_edges();
    test_noise_estimation_and_ink_model();
    test_detector_guards();
    std::cout << "All Bete line detector tests passed.\n";
    return 0;
}
