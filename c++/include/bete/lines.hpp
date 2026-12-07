#pragma once

#include "bete/image.hpp"

#include <cstddef>
#include <cstdint>
#include <functional>
#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

namespace bete::lines {

enum class PointKind : std::uint8_t { line = 0, isolated_blob = 1 };

struct RidgePoint {
    std::size_t pixel_index{0};
    double x{0.0};
    double y{0.0};
    double normal_x{0.0};
    double normal_y{0.0};
    double strength{0.0};
    double sigma{0.0};
    double noise{0.0};
    int downsample{1};
    int polarity{0};
    PointKind kind{PointKind::line};
    bool coarse_layer{false};
    double profile_area{0.0};
    double profile_contrast{0.0};
    double profile_variance{0.0};
    double width{0.0};
    int validation_reason{0}; // 0 valid/not checked; 1 no profile; 2 coarse haze; 3 low contrast; 4 off-center; 5 too thin; 6 blob mismatch
    bool alive{true};
    bool validated{false};
    bool striped{false};
    bool centered{false};
};

struct NoiseOptions {
    int polarity{0};              // +1 = dark ink, -1 = light ink, 0 = infer from image
    double contrast{0.08};
    int tile{0};                  // zero selects max(8, 6% of the shorter image side)
};

struct InkModel {
    image::GrayImage grayscale;
    bool dark_ink{true};
    int tile_size{48};
    int tiles_x{0}, tiles_y{0};
    int padded_width{0}, padded_height{0};
    double ink_level{0.0};
    double minimum_contrast{0.15};
    std::vector<float> paper_tiles;
    std::vector<std::uint8_t> mask;       // padded binary mask, one sample border
    std::vector<float> distance_transform; // chamfer distance to paper

    double paper_at(double x, double y) const;
    double ink_at(double x, double y) const;
    bool is_ink(int x, int y) const;
    double distance_to_paper(int x, int y) const;
};

double estimate_noise(const image::GrayImage& grayscale,
                      const NoiseOptions& options = {});
std::optional<InkModel> build_ink_model(const image::GrayImage& grayscale,
                                        double noise_sigma,
                                        int polarity,
                                        int tile_size = 48,
                                        double mask_fraction = 0.5);

class RidgeAccumulator {
public:
    RidgeAccumulator(int width, int height);
    void put(double x, double y, double normal_x, double normal_y,
             double strength, double sigma, int downsample,
             int polarity, PointKind kind, double noise);
    std::vector<RidgePoint> collect(double min_strength = 0.0) const;
    int width() const noexcept { return width_; }
    int height() const noexcept { return height_; }

private:
    int width_;
    int height_;
    std::vector<std::optional<RidgePoint>> fine_;
    std::unordered_map<std::size_t, RidgePoint> coarse_;
};

std::vector<double> scale_list(double min_width, double max_width);

struct PrepareOptions {
    double min_width{1.0};
    double max_width{0.0};        // zero selects max(3*min_width, max_width_frac*min(image))
    double max_width_frac{0.2};
    std::size_t max_pixels{6000000};
    double min_stroke_px{2.0};
    double contrast{0.08};
    int polarity{0};              // +1 dark, -1 light, 0 automatic
};

struct PreparedImage {
    image::GrayImage gray;
    int original_width{0}, original_height{0};
    int width{0}, height{0};
    double scale{1.0}, scale_x{1.0}, scale_y{1.0};
    double working_min_width{1.0}, working_max_width{1.0}, working_edge_sigma{1.2};
    double effective_max_width{1.0};
    std::optional<double> thinnest_stroke;
    bool budget_exceeded{false};
    std::string scale_reason;
};

std::optional<double> thinnest_stroke(const image::GrayImage& grayscale,
                                      double contrast = 0.08,
                                      int polarity = 0);
PreparedImage prepare_image(const image::GrayImage& grayscale,
                            const PrepareOptions& options = {});


double kernel_noise_gain(const std::vector<float>& a, const std::vector<float>& b);

struct ProfileMeasurement {
    double offset{0.0};
    double area{0.0};
    double contrast{0.0};
    double variance{0.0};
};
struct BlobMeasurement {
    double x{0.0}, y{0.0};
    double area{0.0};
    double contrast{0.0};
    double elongation{1.0};
};

std::optional<ProfileMeasurement> measure_profile(
    const image::GrayImage& grayscale,double x,double y,
    double normal_x,double normal_y,double sigma,int polarity,
    double search_radius = 0.75);
double body_contrast(const image::GrayImage& grayscale,double x,double y,
                     double normal_x,double normal_y,double width,int polarity,
                     double fraction = 0.4);
std::optional<BlobMeasurement> measure_blob(
    const image::GrayImage& grayscale,double x,double y,double sigma,int polarity);

std::size_t scan_ridge_scale(const image::GrayImage& grayscale,
                             double sigma,
                             int polarity_mode,
                             double threshold_low,
                             RidgeAccumulator& accumulator,
                             double noise_sigma = 0.0,
                             double noise_low = 0.0);


// Canny-style edge maxima with parabolic sub-pixel correction (Devernay).
std::size_t scan_edges(const image::GrayImage& grayscale,
                       double sigma,
                       double threshold_low,
                       RidgeAccumulator& accumulator,
                       double noise_sigma = 0.0,
                       double noise_low = 0.0);

enum class DetectionMode { lines, edges };

struct DetectionStageOptions {
    DetectionMode mode{DetectionMode::lines};
    int polarity{0};              // +1 dark, -1 light, 0 auto, 2 both
    double min_width{1.0};
    double max_width{0.0};         // zero selects the original image-size-based automatic limit
    double max_width_frac{0.2};
    double edge_sigma{1.2};
    double threshold_low{0.02};
    double noise_low{0.0};
    bool auto_noise{true};
    std::optional<double> fixed_noise_sigma;
    double contrast{0.08};
    bool inner_detail{false};
};

struct DetectionStageResult {
    std::vector<RidgePoint> candidates;
    std::vector<double> scales;
    int polarity{0};
    std::size_t raw_points{0};
    std::size_t alive_points{0};  // zero until validate/suppress are executed
    bool validated{false};
    bool postprocessed{false};
    double noise_sigma{0.0};
    double psf{0.0};
};

DetectionStageResult scan_stage(const image::GrayImage& grayscale,
                                  const DetectionStageOptions& options = {});
std::size_t validate_candidates(const image::GrayImage& grayscale,
                                DetectionStageResult& stage,
                                double contrast = 0.08);
std::size_t suppress_candidates(DetectionStageResult& stage,
                                bool inner_detail = false);

struct LinkOptions {
    double threshold_low{0.012};
    double threshold_high{0.024};
    double noise_low{3.0};
    double noise_high{5.0};
    double max_turn_degrees{30.0};
    bool edge_mode{false};
};

struct LinkedChains {
    std::vector<std::vector<std::size_t>> chains;
    std::vector<std::uint8_t> used; // 0 unused, 1 belongs to a chain, 2 absorbed duplicate
    int max_downsample{1};
};

LinkedChains link_candidates(const DetectionStageResult& stage,
                             const LinkOptions& options = {});

struct ChainSample {
    double x{0.0}, y{0.0};
    double normal_x{1.0}, normal_y{0.0};
    double strength{0.0}, sigma{1.0};
    double width{0.0}, area{0.0}, contrast{0.0};
    int polarity{1}, downsample{1};
    bool token{false}, gap{false};
};

struct StrokeChain {
    std::vector<ChainSample> points;
    bool closed{false};
    bool dashed{false};
    bool token_line{false};
    bool gap_close{false};
};

struct BridgeEnd {
    std::size_t chain_index{0};
    int end{0};
    double x{0.0}, y{0.0};
    double dx{0.0}, dy{0.0};
    double length{0.0};
    double total_length{0.0};
    double width{0.0};
    int polarity{1};
    bool token_line{false};
};

struct BridgeOptions {
    double gap_ratio{12.0};
    double gap_angle_degrees{12.0};
    double straight_tolerance{0.75};
    bool dotted{true};
    bool edge_mode{false};
    bool bridge_white{false};
    bool covered_only{false};
    int max_passes{40};
    std::function<bool(const BridgeEnd&,const BridgeEnd&)> covered;
    std::function<bool(const BridgeEnd&)> free_end;
    std::function<bool(const BridgeEnd&,double,double)> turns_away;
};

struct BridgeResult {
    std::vector<StrokeChain> chains;
    std::size_t joined_gaps{0};
    std::size_t joined_dash_chains{0};
    std::size_t closed_loops{0};
};

std::vector<StrokeChain> materialize_chains(const DetectionStageResult& stage,
                                            const LinkedChains& linked);
BridgeResult bridge_chains(const std::vector<StrokeChain>& input,
                           const BridgeOptions& options = {});

struct PipelineOptions {
    PrepareOptions prepare;
    DetectionStageOptions scan;
    LinkOptions link;
    BridgeOptions bridge;
    bool validate{true};
    bool suppress{true};
};

struct PipelineResult {
    PreparedImage prepared;
    DetectionStageResult stage;
    LinkedChains linked;
    std::vector<StrokeChain> chains;
    BridgeResult bridged;
};

PipelineResult detect_pipeline(const image::GrayImage& grayscale,
                               const PipelineOptions& options = {});

} // namespace bete::lines
