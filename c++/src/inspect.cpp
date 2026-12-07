#include "bete/inspect.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <limits>
#include <numeric>
#include <stdexcept>

namespace bete::inspect {
namespace {

using Vec3 = std::array<double, 3>;
using Mat3 = std::array<Vec3, 3>;
constexpr double kPi = 3.141592653589793238462643383279502884;
constexpr double kDeg = 180.0 / kPi;

double clamp(double x, double lo, double hi) {
    return std::max(lo, std::min(hi, x));
}

double norm3(const Vec3& v) {
    return std::hypot(v[0], v[1], v[2]);
}

Vec3 cross(const Vec3& a, const Vec3& b) {
    return {
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    };
}

Mat3 transpose(const Mat3& a) {
    Mat3 out{};
    for (std::size_t r = 0; r < 3; ++r)
        for (std::size_t c = 0; c < 3; ++c)
            out[r][c] = a[c][r];
    return out;
}

Mat3 multiply(const Mat3& a, const Mat3& b) {
    Mat3 out{};
    for (std::size_t r = 0; r < 3; ++r)
        for (std::size_t c = 0; c < 3; ++c)
            for (std::size_t k = 0; k < 3; ++k)
                out[r][c] += a[r][k] * b[k][c];
    return out;
}

double determinant(const Mat3& m) {
    return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
         - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
         + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
}

std::optional<Mat3> inverse(const Mat3& m) {
    const double a = m[0][0], b = m[0][1], c = m[0][2];
    const double d = m[1][0], e = m[1][1], f = m[1][2];
    const double g = m[2][0], h = m[2][1], i = m[2][2];

    const double A = e * i - f * h;
    const double B = -(d * i - f * g);
    const double C = d * h - e * g;
    const double det = a * A + b * B + c * C;
    if (!(std::abs(det) > 1e-300) || !std::isfinite(det)) return std::nullopt;

    return Mat3{{
        {{A / det, -(b * i - c * h) / det, (b * f - c * e) / det}},
        {{B / det, (a * i - c * g) / det, -(a * f - c * d) / det}},
        {{C / det, -(a * h - b * g) / det, (a * e - b * d) / det}}
    }};
}

std::optional<Vec3> null_vector(const Mat3& m) {
    const std::array<Vec3, 3> candidates{
        cross(m[0], m[1]), cross(m[0], m[2]), cross(m[1], m[2])
    };
    Vec3 best{};
    double best_norm = 0.0;
    for (const auto& candidate : candidates) {
        const double n = norm3(candidate);
        if (n > best_norm) {
            best_norm = n;
            best = candidate;
        }
    }
    if (!(best_norm > 0.0) || !std::isfinite(best_norm)) return std::nullopt;
    for (double& value : best) value /= best_norm;
    return best;
}

// Real roots of lambda^3 + p2*lambda^2 + p1*lambda + p0.
std::vector<double> cubic_roots(double p2, double p1, double p0) {
    const double q = (3.0 * p1 - p2 * p2) / 9.0;
    const double r = (9.0 * p2 * p1 - 27.0 * p0 - 2.0 * p2 * p2 * p2) / 54.0;
    const double discriminant = q * q * q + r * r;
    const double shift = -p2 / 3.0;

    if (discriminant > 0.0) {
        const double root = std::sqrt(discriminant);
        return {shift + std::cbrt(r + root) + std::cbrt(r - root)};
    }
    if (std::abs(q) <= std::numeric_limits<double>::epsilon()) return {shift};

    const double denominator = std::sqrt(std::max(0.0, -q * q * q));
    if (!(denominator > 0.0)) return {shift};
    const double theta = std::acos(clamp(r / denominator, -1.0, 1.0));
    const double magnitude = 2.0 * std::sqrt(-q);
    return {
        shift + magnitude * std::cos(theta / 3.0),
        shift + magnitude * std::cos((theta + 2.0 * kPi) / 3.0),
        shift + magnitude * std::cos((theta + 4.0 * kPi) / 3.0)
    };
}

struct RawEllipse {
    double cx{0.0}, cy{0.0}, a{0.0}, b{0.0}, theta{0.0};
};

std::optional<RawEllipse> conic_to_ellipse(
    double A, double B, double C, double D, double E, double F) {
    const double denominator = B * B - 4.0 * A * C;
    if (!(denominator < 0.0) || !std::isfinite(denominator)) return std::nullopt;

    const double xc = (2.0 * C * D - B * E) / denominator;
    const double yc = (2.0 * A * E - B * D) / denominator;
    const double F0 = A * xc * xc + B * xc * yc + C * yc * yc + D * xc + E * yc + F;
    const double trace = A + C;
    const double root = std::hypot(A - C, B);
    const double lambda1 = (trace + root) / 2.0;
    const double lambda2 = (trace - root) / 2.0;
    if (std::abs(lambda1) < 1e-300 || std::abs(lambda2) < 1e-300) return std::nullopt;

    const double q1 = -F0 / lambda1;
    const double q2 = -F0 / lambda2;
    if (!(q1 > 0.0 && q2 > 0.0)) return std::nullopt;

    const double r1 = std::sqrt(q1);
    const double r2 = std::sqrt(q2);
    const double major = std::max(r1, r2);
    const double minor = std::min(r1, r2);
    const double lambda_major_axis = std::abs(lambda1) < std::abs(lambda2) ? lambda1 : lambda2;

    double vx = B / 2.0;
    double vy = lambda_major_axis - A;
    if (std::abs(vx) + std::abs(vy) < 1e-12) {
        vx = lambda_major_axis - C;
        vy = B / 2.0;
    }
    if (std::abs(vx) + std::abs(vy) < 1e-12) {
        vx = 1.0;
        vy = 0.0;
    }
    return RawEllipse{xc, yc, major, minor, std::atan2(vy, vx)};
}

struct EllipseWithDistance {
    RawEllipse ellipse;
    std::array<double, 6> conic{};
    double mean_x{0.0}, mean_y{0.0}, scale{1.0};

    double distance(const Point2& point) const {
        const double x = (point.x - mean_x) / scale;
        const double y = (point.y - mean_y) / scale;
        const auto& c = conic;
        const double value = c[0] * x * x + c[1] * x * y + c[2] * y * y
                           + c[3] * x + c[4] * y + c[5];
        const double gx = 2.0 * c[0] * x + c[1] * y + c[3];
        const double gy = c[1] * x + 2.0 * c[2] * y + c[4];
        const double gradient = std::hypot(gx, gy);
        return gradient > 0.0 ? std::abs(value) / gradient * scale
                              : std::numeric_limits<double>::infinity();
    }
};

std::optional<EllipseWithDistance> fit_once(const std::vector<Point2>& points) {
    const std::size_t n = points.size();
    if (n < 6) return std::nullopt;

    double mean_x = 0.0, mean_y = 0.0;
    for (const auto& point : points) {
        if (!std::isfinite(point.x) || !std::isfinite(point.y)) return std::nullopt;
        mean_x += point.x;
        mean_y += point.y;
    }
    mean_x /= static_cast<double>(n);
    mean_y /= static_cast<double>(n);

    double scale_squared = 0.0;
    for (const auto& point : points) {
        const double dx = point.x - mean_x, dy = point.y - mean_y;
        scale_squared += dx * dx + dy * dy;
    }
    const double scale = std::sqrt(scale_squared / static_cast<double>(n));
    if (!(scale > 0.0) || !std::isfinite(scale)) return std::nullopt;

    Mat3 S1{}, S2{}, S3{};
    for (const auto& point : points) {
        const double x = (point.x - mean_x) / scale;
        const double y = (point.y - mean_y) / scale;
        const Vec3 d1{x * x, x * y, y * y};
        const Vec3 d2{x, y, 1.0};
        for (std::size_t r = 0; r < 3; ++r) {
            for (std::size_t c = 0; c < 3; ++c) {
                S1[r][c] += d1[r] * d1[c];
                S2[r][c] += d1[r] * d2[c];
                S3[r][c] += d2[r] * d2[c];
            }
        }
    }

    const auto S3_inverse = inverse(S3);
    if (!S3_inverse) return std::nullopt;
    Mat3 T = multiply(*S3_inverse, transpose(S2));
    for (auto& row : T) for (double& value : row) value = -value;
    const Mat3 S2T = multiply(S2, T);
    Mat3 M{};
    for (std::size_t r = 0; r < 3; ++r)
        for (std::size_t c = 0; c < 3; ++c)
            M[r][c] = S1[r][c] + S2T[r][c];

    // C1^-1 * M for the ellipse constraint 4AC - B^2 = 1.
    const Mat3 Mp{{
        {{M[2][0] / 2.0, M[2][1] / 2.0, M[2][2] / 2.0}},
        {{-M[1][0], -M[1][1], -M[1][2]}},
        {{M[0][0] / 2.0, M[0][1] / 2.0, M[0][2] / 2.0}}
    }};
    const double trace = Mp[0][0] + Mp[1][1] + Mp[2][2];
    const double minor_sum =
        Mp[0][0] * Mp[1][1] - Mp[0][1] * Mp[1][0]
      + Mp[0][0] * Mp[2][2] - Mp[0][2] * Mp[2][0]
      + Mp[1][1] * Mp[2][2] - Mp[1][2] * Mp[2][1];
    const double det = determinant(Mp);

    std::optional<Vec3> best_a1;
    double best_condition = 0.0;
    for (const double lambda : cubic_roots(-trace, minor_sum, -det)) {
        Mat3 shifted = Mp;
        for (std::size_t i = 0; i < 3; ++i) shifted[i][i] -= lambda;
        const auto v = null_vector(shifted);
        if (!v) continue;
        const double condition = 4.0 * (*v)[0] * (*v)[2] - (*v)[1] * (*v)[1];
        if (condition > best_condition) {
            best_condition = condition;
            best_a1 = *v;
        }
    }
    if (!best_a1) return std::nullopt;

    Vec3 a2{};
    for (std::size_t r = 0; r < 3; ++r)
        a2[r] = T[r][0] * (*best_a1)[0] + T[r][1] * (*best_a1)[1] + T[r][2] * (*best_a1)[2];

    const auto ellipse = conic_to_ellipse(
        (*best_a1)[0], (*best_a1)[1], (*best_a1)[2], a2[0], a2[1], a2[2]);
    if (!ellipse) return std::nullopt;

    EllipseWithDistance result;
    result.ellipse = *ellipse;
    result.conic = {(*best_a1)[0], (*best_a1)[1], (*best_a1)[2], a2[0], a2[1], a2[2]};
    result.mean_x = mean_x;
    result.mean_y = mean_y;
    result.scale = scale;
    result.ellipse.cx = mean_x + scale * result.ellipse.cx;
    result.ellipse.cy = mean_y + scale * result.ellipse.cy;
    result.ellipse.a *= scale;
    result.ellipse.b *= scale;
    return result;
}

double percentile_nearest_rank(std::vector<double> values, double p) {
    if (values.empty()) return 0.0;
    std::sort(values.begin(), values.end());
    const double raw = p * static_cast<double>(values.size() - 1);
    const auto index = static_cast<std::size_t>(clamp(std::floor(raw + 0.5), 0.0,
                                         static_cast<double>(values.size() - 1)));
    return values[index];
}

} // namespace

std::optional<EllipseFit> fit_ellipse(const std::vector<Point2>& points, double pixel_floor) {
    if (points.size() < 6 || !(pixel_floor >= 0.0) || !std::isfinite(pixel_floor))
        return std::nullopt;

    std::vector<Point2> retained = points;
    auto fit = fit_once(retained);
    for (int iteration = 0; iteration < 2 && fit; ++iteration) {
        std::vector<double> distances;
        distances.reserve(retained.size());
        for (const auto& point : retained) distances.push_back(fit->distance(point));

        const double mad = 1.4826 * percentile_nearest_rank(distances, 0.5);
        const double limit = std::max(3.0 * mad, 0.5 * pixel_floor);
        std::vector<Point2> keep;
        keep.reserve(retained.size());
        for (std::size_t i = 0; i < retained.size(); ++i)
            if (distances[i] <= limit) keep.push_back(retained[i]);

        if (keep.size() == retained.size() || keep.size() < 6) break;
        auto improved = fit_once(keep);
        if (!improved) break;
        retained = std::move(keep);
        fit = std::move(improved);
    }
    if (!fit) return std::nullopt;

    std::vector<double> residuals;
    residuals.reserve(retained.size());
    double squared_sum = 0.0;
    for (const auto& point : retained) {
        const double distance = fit->distance(point);
        residuals.push_back(distance);
        squared_sum += distance * distance;
    }
    (void)residuals;

    double angle = std::fmod(-fit->ellipse.theta * kDeg, 180.0);
    if (angle < 0.0) angle += 180.0;
    const double rms = std::sqrt(squared_sum / static_cast<double>(retained.size()));
    if (!std::isfinite(rms) || !std::isfinite(fit->ellipse.cx) ||
        !std::isfinite(fit->ellipse.cy) || !std::isfinite(fit->ellipse.a) ||
        !std::isfinite(fit->ellipse.b)) return std::nullopt;

    return EllipseFit{
        fit->ellipse.cx, fit->ellipse.cy,
        fit->ellipse.a, fit->ellipse.b, angle,
        rms, retained.size(), points.size()
    };
}

} // namespace bete::inspect
