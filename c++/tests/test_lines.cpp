#include "bete/lines.hpp"

#include <cassert>
#include <cmath>
#include <utility>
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








void test_bidirectional_chain_linking() {
    DetectionStageResult stage;
    stage.max_downsample = 1;
    for (int k = 0; k < 8; ++k) {
        RidgePoint point;
        point.x = 40.0; point.y = 12.0 + 2.0 * k;
        point.pixel_index = static_cast<std::size_t>(std::lround(point.y)) * 100 + 40;
        point.normal_x = 1.0; point.normal_y = 0.0;
        point.strength = 0.8 + 0.01 * k;
        point.sigma = 1.0; point.noise = 0.001;
        point.downsample = 1; point.polarity = 1;
        point.profile_area = 3.0; point.profile_contrast = 1.0; point.width = 3.0;
        point.alive = true; point.validated = true;
        stage.candidates.push_back(point);
    }
    LinkOptions options;
    options.threshold_low = 0.1;
    options.threshold_high = 0.2;
    options.noise_low = 3.0;
    options.noise_high = 5.0;
    const auto linked = link_candidates(stage,options);
    assert(linked.chains.size() == 1);
    assert(linked.chains.front().size() == 8);
    assert(linked.used.size() == 8);
    for (const auto i : linked.chains.front()) assert(linked.used[i] == 1);
    assert(linked.max_downsample == 1);
    for (std::size_t k = 1; k < linked.chains.front().size(); ++k) {
        const auto a = linked.chains.front()[k-1];
        const auto b = linked.chains.front()[k];
        assert(stage.candidates[a].y < stage.candidates[b].y);
    }
}

void test_chain_link_hysteresis_and_turn_limit() {
    DetectionStageResult stage;
    auto make = [](double x,double y,double strength,double nx,double ny) {
        RidgePoint p;
        p.x=x;p.y=y;p.normal_x=nx;p.normal_y=ny;
        p.pixel_index=static_cast<std::size_t>(std::lround(y))*120+
                      static_cast<std::size_t>(std::lround(x));
        p.strength=strength;p.sigma=1.0;p.noise=0.0;
        p.downsample=1;p.polarity=1;p.profile_area=3.0;p.profile_contrast=1.0;
        p.width=3.0;p.alive=true;p.validated=true;
        return p;
    };
    stage.candidates.push_back(make(50,10,0.9,1,0));
    stage.candidates.push_back(make(50,12,0.7,1,0));
    stage.candidates.push_back(make(50,14,0.2,1,0)); // above low, below high: can continue, not seed
    stage.candidates.push_back(make(52,16,0.4,0,1)); // sharp turn: rejected
    LinkOptions options;
    options.threshold_low=0.15;
    options.threshold_high=0.5;
    options.max_turn_degrees=30;
    const auto linked=link_candidates(stage,options);
    assert(!linked.chains.empty());
    assert(linked.chains.front().size()==3);
    assert(linked.chains.front()[0]==0);
    assert(linked.chains.front()[1]==1);
    assert(linked.chains.front()[2]==2);
    assert(linked.used[3]==0);
}



void test_uniform_dotted_chain_join() {
    std::vector<StrokeChain> input;
    for (const int start : {10,40,70}) {
        StrokeChain chain;
        for (const int dx : {0,10,20}) {
            ChainSample point;
            point.x=start+dx;point.y=24;
            point.normal_x=0.0;point.normal_y=1.0;
            point.width=2.0;point.sigma=1.0;
            point.polarity=1;point.strength=1.0;
            chain.points.push_back(point);
        }
        input.push_back(chain);
    }
    BridgeOptions options;
    options.gap_ratio=12.0;
    options.dotted=true;
    options.free_end=[](const BridgeEnd&){return true;};
    const auto joined=bridge_chains(input,options);
    assert(joined.chains.size()==1);
    assert(joined.joined_dash_chains==1);
    assert(joined.chains.front().dashed);
    assert(joined.chains.front().points.size()==9);
    assert(joined.chains.front().points[3].gap);
    assert(joined.chains.front().points[6].gap);
}

void test_dotted_chain_requires_free_ends() {
    std::vector<StrokeChain> input;
    for (const int start : {10,40,70}) {
        StrokeChain chain;
        for (const int dx : {0,10,20}) {
            ChainSample point;
            point.x=start+dx;point.y=24;
            point.normal_x=0.0;point.normal_y=1.0;
            point.width=2.0;point.sigma=1.0;point.polarity=1;
            chain.points.push_back(point);
        }
        input.push_back(chain);
    }
    BridgeOptions options;
    options.gap_ratio=12.0;
    options.dotted=true;
    options.free_end=[](const BridgeEnd&){return false;};
    const auto blocked=bridge_chains(input,options);
    assert(blocked.joined_dash_chains==0);
    assert(blocked.chains.size()==3);
}


void test_end_to_end_pipeline_on_blank_page() {
    GrayImage blank(128,96,0.98f);
    PipelineOptions options;
    options.prepare.max_pixels=100000;
    options.scan.mode=DetectionMode::lines;
    options.scan.polarity=1;
    options.scan.auto_noise=false;
    const auto result=detect_pipeline(blank,options);
    assert(result.prepared.original_width==128);
    assert(result.prepared.original_height==96);
    assert(result.prepared.width==128);
    assert(result.prepared.height==96);
    assert(result.prepared.scale==1.0);
    assert(result.stage.validated);
    assert(result.stage.postprocessed);
    assert(result.stage.raw_points==0);
    assert(result.stage.alive_points==0);
    assert(result.linked.chains.empty());
    assert(result.chains.empty());
    assert(result.bridged.chains.empty());
}

void test_bridge_collinear_endpoints_when_covered() {
    StrokeChain a,b;
    for (int x : {10,20,30}) {
        ChainSample p; p.x=x;p.y=20;p.normal_x=0;p.normal_y=1;
        p.width=2;p.sigma=1;p.polarity=1;
        a.points.push_back(p);
    }
    for (int x : {35,45,55}) {
        ChainSample p; p.x=x;p.y=20;p.normal_x=0;p.normal_y=1;
        p.width=2;p.sigma=1;p.polarity=1;
        b.points.push_back(p);
    }
    BridgeOptions options;
    options.gap_ratio=4.0;
    options.covered=[](const BridgeEnd&,const BridgeEnd&){return true;};
    const auto joined=bridge_chains({a,b},options);
    assert(joined.chains.size()==1);
    assert(joined.joined_gaps==1);
    assert(joined.chains.front().points.size()==6);
    assert(joined.chains.front().points[3].gap);
}

void test_bridge_white_gap_requires_evidence() {
    StrokeChain a,b;
    for (int x : {10,20,30}) {
        ChainSample p; p.x=x;p.y=20;p.normal_x=0;p.normal_y=1;
        p.width=2;p.sigma=1;p.polarity=1;
        a.points.push_back(p);
    }
    for (int x : {35,45,55}) {
        ChainSample p; p.x=x;p.y=20;p.normal_x=0;p.normal_y=1;
        p.width=2;p.sigma=1;p.polarity=1;
        b.points.push_back(p);
    }
    BridgeOptions options;
    options.gap_ratio=4.0;
    options.covered_only=true;
    const auto blocked=bridge_chains({a,b},options);
    assert(blocked.chains.size()==2);
    assert(blocked.joined_gaps==0);
}

void test_bridge_closes_near_loop() {
    StrokeChain chain;
    const std::vector<std::pair<double,double>> xy{
        {10,10},{10,5},{15,5},{20,5},{20,15},{15,15},{10,15},{10,11}
    };
    for(const auto& item:xy){
        ChainSample p;p.x=item.first;p.y=item.second;
        p.normal_x=1;p.normal_y=0;p.width=1;p.sigma=1;p.polarity=1;
        chain.points.push_back(p);
    }
    BridgeOptions options;
    options.gap_ratio=3.0;
    const auto closed=bridge_chains({chain},options);
    assert(closed.chains.size()==1);
    assert(closed.chains.front().closed);
    assert(closed.closed_loops==1);
}

void test_duplicate_chain_samples_are_absorbed() {
    DetectionStageResult stage;
    for(int k=0;k<4;++k){
        RidgePoint p;
        p.x=20.0;p.y=10.0+2.0*k;
        p.pixel_index=static_cast<std::size_t>(std::lround(p.y))*80+20;
        p.normal_x=1;p.normal_y=0;p.strength=0.9;
        p.sigma=1;p.noise=0;p.downsample=1;p.polarity=1;
        p.profile_area=3;p.profile_contrast=1;p.width=3;p.alive=true;
        stage.candidates.push_back(p);
        RidgePoint duplicate=p;
        duplicate.x+=0.25;duplicate.strength=0.7;
        stage.candidates.push_back(duplicate);
    }
    LinkOptions options;
    options.threshold_low=0.1;options.threshold_high=0.2;
    const auto linked=link_candidates(stage,options);
    assert(linked.chains.size()==1);
    assert(linked.chains.front().size()==4);
    for(std::size_t i=1;i<stage.candidates.size();i+=2)
        assert(linked.used[i]==2);
}

void test_candidate_suppression() {
    DetectionStageResult stage;
    RidgePoint strong;
    strong.pixel_index = 20 * 100 + 20;
    strong.x = 20.0; strong.y = 20.0;
    strong.normal_x = 1.0; strong.normal_y = 0.0;
    strong.strength = 2.0; strong.sigma = 1.0;
    strong.downsample = 1; strong.polarity = 1;
    strong.profile_area = 3.0; strong.profile_contrast = 1.0; strong.width = 3.0;
    strong.validated = true; strong.alive = true;

    RidgePoint weak = strong;
    weak.pixel_index = 20 * 100 + 21;
    weak.x = 21.0; weak.strength = 1.0;
    stage.candidates = {strong,weak};
    stage.validated = true;
    const auto alive = suppress_candidates(stage);
    assert(alive == 1);
    assert(stage.postprocessed);
    assert(stage.candidates[0].alive);
    assert(!stage.candidates[1].alive);
    assert(stage.candidates[1].validation_reason == 7);

    DetectionStageResult blob_stage;
    RidgePoint blob = strong;
    blob.kind = PointKind::isolated_blob;
    blob.x = 30.0; blob.y = 30.0;
    blob.pixel_index = 30 * 100 + 30;
    blob.strength = 3.0; blob.sigma = 1.5;
    RidgePoint spoke = strong;
    spoke.x = 34.0; spoke.y = 30.0;
    spoke.pixel_index = 30 * 100 + 34;
    spoke.normal_x = 0.0; spoke.normal_y = 1.0;
    spoke.strength = 0.8;
    spoke.sigma = 0.8;
    blob_stage.candidates = {blob,spoke};
    assert(suppress_candidates(blob_stage) == 1);
    assert(blob_stage.candidates[0].alive);
    assert(!blob_stage.candidates[1].alive);

    DetectionStageResult striped_stage;
    RidgePoint striped = strong;
    striped.striped = true;
    striped_stage.candidates = {striped};
    assert(suppress_candidates(striped_stage) == 0);
    assert(!striped_stage.candidates[0].alive);
    assert(striped_stage.candidates[0].validation_reason == 8);
}

void test_duplicate_candidate_pixel_collision() {
    DetectionStageResult stage;
    RidgePoint a;
    a.pixel_index=10*40+10; a.x=10.1; a.y=10.1;
    a.normal_x=1; a.normal_y=0; a.strength=1.0; a.sigma=1.0;
    a.profile_area=2.0; a.profile_contrast=1.0; a.width=2.0;
    RidgePoint b=a;
    b.x=10.2; b.y=10.2; b.strength=2.0;
    stage.candidates={a,b};
    assert(suppress_candidates(stage)==1);
    assert(!stage.candidates[0].alive);
    assert(stage.candidates[1].alive);
}

void test_candidate_validation_pass() {
    GrayImage image(100, 70, 0.97f);
    for (int y = 8; y < 62; ++y)
        for (int x = 30; x <= 36; ++x) image.at(x,y) = 0.04f;

    DetectionStageResult stage;
    stage.noise_sigma = 0.0;
    RidgePoint point;
    point.pixel_index = 33 * 100 + 33;
    point.x = 33.0; point.y = 33.0;
    point.normal_x = 1.0; point.normal_y = 0.0;
    point.strength = 1.0; point.sigma = 1.5;
    point.downsample = 1; point.polarity = 1;
    point.kind = PointKind::line;
    stage.candidates.push_back(point);

    const auto alive = validate_candidates(image, stage, 0.08);
    assert(alive == 1);
    assert(stage.validated && !stage.postprocessed);
    assert(stage.alive_points == 1);
    assert(stage.candidates[0].alive && stage.candidates[0].validated);
    assert(stage.candidates[0].validation_reason == 0);
    assert(stage.candidates[0].profile_contrast > 0.8);
    assert(stage.candidates[0].profile_area > 5.0);
    assert(stage.candidates[0].width > 5.0);

    GrayImage faint(100, 70, 0.97f);
    for (int y = 8; y < 62; ++y)
        for (int x = 30; x <= 36; ++x) faint.at(x,y) = 0.94f;
    DetectionStageResult weak;
    weak.noise_sigma = 0.0;
    weak.candidates.push_back(point);
    assert(validate_candidates(faint, weak, 0.08) == 0);
    assert(weak.validated && !weak.postprocessed);
    assert(!weak.candidates[0].alive);
    assert(weak.candidates[0].validation_reason == 3);
}

void test_raw_profile_and_blob_measurement() {
    GrayImage line_image(80, 60, 0.97f);
    for (int y = 8; y < 52; ++y)
        for (int x = 28; x <= 34; ++x) line_image.at(x,y) = 0.04f;
    const auto profile = measure_profile(line_image,31.0,30.0,1.0,0.0,1.5,1);
    assert(profile.has_value());
    assert(std::abs(profile->offset) < 0.3);
    assert(profile->area > 5.0);
    assert(profile->contrast > 0.8);
    assert(profile->variance >= 0.0);
    const double body = body_contrast(line_image,31.0,30.0,1.0,0.0,profile->area/profile->contrast,1);
    assert(body > 0.8);

    GrayImage blob_image(80, 60, 0.97f);
    for (int y = 20; y <= 34; ++y)
        for (int x = 30; x <= 44; ++x)
            if (std::hypot(x-37.0,y-27.0) <= 6.0) blob_image.at(x,y)=0.04f;
    const auto blob = measure_blob(blob_image,37.0,27.0,2.0,1);
    assert(blob.has_value());
    assert(std::abs(blob->x-37.0)<0.2 && std::abs(blob->y-27.0)<0.2);
    assert(blob->area > 50.0);
    assert(blob->contrast > 0.8);
    assert(blob->elongation < 1.2);
}

void test_multi_scale_scan_stage() {
    GrayImage image(128, 128, 0.97f);
    for (int y = 8; y < 120; ++y)
        for (int x = 60; x <= 65; ++x) image.at(x,y) = 0.04f;

    DetectionStageOptions options;
    options.mode = DetectionMode::lines;
    options.polarity = 1;
    options.min_width = 1.0;
    options.max_width = 8.0;
    options.threshold_low = 0.0001;
    options.auto_noise = false;
    const auto line_stage = scan_stage(image, options);
    assert(!line_stage.scales.empty());
    assert(line_stage.scales.front() == 0.75);
    assert(line_stage.polarity == 1);
    assert(line_stage.raw_points > 0);
    assert(line_stage.candidates.size() == line_stage.raw_points);
    assert(!line_stage.postprocessed && line_stage.alive_points == 0);

    options.mode = DetectionMode::edges;
    options.edge_sigma = 1.2;
    const auto edge_stage = scan_stage(image, options);
    assert(edge_stage.scales.size() == 1);
    assert(edge_stage.scales.front() == 1.2);
    assert(edge_stage.raw_points > 0);
}

void test_stroke_aware_preparation() {
    GrayImage blank(200, 200, 0.97f);
    PrepareOptions guarded;
    guarded.max_pixels = 100;
    const auto no_feature_scale = prepare_image(blank, guarded);
    assert(no_feature_scale.scale == 1.0);
    assert(no_feature_scale.budget_exceeded);
    assert(!no_feature_scale.thinnest_stroke.has_value());

    GrayImage bars(500, 500, 0.97f);
    for (int y = 10; y < 500; y += 20)
        for (int dy = 0; dy < 8 && y + dy < 500; ++dy)
            for (int x = 0; x < 500; ++x) bars.at(x,y+dy) = 0.04f;

    const auto thin = thinnest_stroke(bars, 0.08, 1);
    assert(thin.has_value());
    assert(*thin > 4.0 && *thin < 10.0);

    PrepareOptions options;
    options.max_pixels = 25000;
    options.min_stroke_px = 2.0;
    options.polarity = 1;
    const auto prepared = prepare_image(bars, options);
    assert(prepared.scale > 1.0);
    assert(prepared.width < bars.width && prepared.height < bars.height);
    assert(prepared.scale_x > 1.0 && prepared.scale_y > 1.0);
    assert(prepared.working_min_width < options.min_width);
    assert(prepared.working_max_width < prepared.effective_max_width);
    assert(!prepared.scale_reason.empty());
}

void test_scale_list_contract() {
    const auto scales = scale_list(1.0,4.0);
    assert(scales.size() == 4);
    assert(std::abs(scales.front()-0.75)<1e-9);
    assert(std::abs(scales[1]-1.061)<1e-9);
    assert(std::abs(scales[2]-1.5)<1e-9);
    assert(std::abs(scales[3]-2.121)<1e-9);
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
    test_stroke_aware_preparation();
    test_scale_list_contract();
    test_multi_scale_scan_stage();
    test_raw_profile_and_blob_measurement();
    test_candidate_validation_pass();
    test_candidate_suppression();
    test_duplicate_candidate_pixel_collision();
    test_bidirectional_chain_linking();
    test_chain_link_hysteresis_and_turn_limit();
    test_duplicate_chain_samples_are_absorbed();
    test_bridge_collinear_endpoints_when_covered();
    test_bridge_white_gap_requires_evidence();
    test_bridge_closes_near_loop();
    test_end_to_end_pipeline_on_blank_page();
    test_uniform_dotted_chain_join();
    test_dotted_chain_requires_free_ends();
    test_detector_guards();
    std::cout << "All Bete line detector tests passed.\n";
    return 0;
}
