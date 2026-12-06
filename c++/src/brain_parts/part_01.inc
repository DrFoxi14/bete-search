#include "bete/brain.hpp"

#include <algorithm>
#include <cmath>
#include <limits>
#include <numeric>
#include <sstream>
#include <tuple>

namespace bete::brain {

namespace {
BigInt parse_decimal_integer(const std::string& value) {
    if (value.empty()) throw std::invalid_argument("empty integer");
    std::size_t i = 0;
    bool negative = false;
    if (value[i] == '-' || value[i] == '+') { negative = value[i] == '-'; ++i; }
    if (i == value.size()) throw std::invalid_argument("invalid integer: " + value);
    BigInt out = 0;
    for (; i < value.size(); ++i) {
        const char c = value[i];
        if (c < '0' || c > '9') throw std::invalid_argument("invalid integer: " + value);
        out *= 10;
        out += c - '0';
    }
    return negative ? -out : out;
}
} // namespace

BigInt gcd(BigInt a, BigInt b) {
    if (a < 0) a = -a;
    if (b < 0) b = -b;
    while (b != 0) {
        BigInt r = a % b;
        a = b;
        b = r;
    }
    return a == 0 ? BigInt(1) : a;
}

BigInt lcm(const BigInt& a, const BigInt& b) {
    if (a == 0 || b == 0) return 0;
    BigInt g = gcd(a, b);
    BigInt out = (a / g) * b;
    return out < 0 ? -out : out;
}

Rational::Rational() : numerator_(0), denominator_(1) {}
Rational::Rational(BigInt numerator, BigInt denominator)
    : numerator_(std::move(numerator)), denominator_(std::move(denominator)) {
    normalize();
}

void Rational::normalize() {
    if (denominator_ == 0) throw std::invalid_argument("zero denominator");
    if (denominator_ < 0) {
        numerator_ = -numerator_;
        denominator_ = -denominator_;
    }
    const BigInt common = gcd(numerator_, denominator_);
    numerator_ /= common;
    denominator_ /= common;
}

Rational Rational::parse(const std::string& value) {
    if (value.empty()) throw std::invalid_argument("empty rational");
    if (value == "none" || value == "0") return Rational(0, 1);
    const auto slash = value.find('/');
    if (slash != std::string::npos) {
        if (value.find('/', slash + 1) != std::string::npos)
            throw std::invalid_argument("invalid rational: " + value);
        return Rational(parse_decimal_integer(value.substr(0, slash)), parse_decimal_integer(value.substr(slash + 1)));
    }
    const auto dot = value.find('.');
    if (dot == std::string::npos) return Rational(parse_decimal_integer(value), 1);
    std::string whole = value.substr(0, dot);
    std::string fraction = value.substr(dot + 1);
    if (whole.empty() || whole == "+" || whole == "-") whole += "0";
    if (fraction.empty()) throw std::invalid_argument("invalid decimal rational: " + value);
    bool negative = !whole.empty() && whole.front() == '-';
    std::string digits = whole;
    if (digits.front() == '+' || digits.front() == '-') digits.erase(digits.begin());
    digits += fraction;
    BigInt n = parse_decimal_integer(digits);
    if (negative) n = -n;
    BigInt d = 1;
    for (std::size_t i = 0; i < fraction.size(); ++i) d *= 10;
    return Rational(n, d);
}

Rational Rational::from_ticks(const BigInt& ticks, const BigInt& grid) {
    return Rational(ticks, grid);
}
Rational Rational::add(const Rational& rhs) const {
    return Rational(numerator_ * rhs.denominator_ + rhs.numerator_ * denominator_,
                    denominator_ * rhs.denominator_);
}
Rational Rational::sub(const Rational& rhs) const {
    return Rational(numerator_ * rhs.denominator_ - rhs.numerator_ * denominator_,
                    denominator_ * rhs.denominator_);
}
Rational Rational::mul(const Rational& rhs) const {
    return Rational(numerator_ * rhs.numerator_, denominator_ * rhs.denominator_);
}
Rational Rational::div(const Rational& rhs) const {
    if (rhs.numerator_ == 0) throw std::invalid_argument("division by zero rational");
    return Rational(numerator_ * rhs.denominator_, denominator_ * rhs.numerator_);
}
bool Rational::is_zero() const noexcept { return numerator_ == 0; }
double Rational::to_double() const {
    return numerator_.convert_to<double>() / denominator_.convert_to<double>();
}
std::string Rational::str() const {
    return numerator_.convert_to<std::string>() + "/" + denominator_.convert_to<std::string>();
}
bool operator==(const Rational& a, const Rational& b) noexcept {
    return a.numerator_ == b.numerator_ && a.denominator_ == b.denominator_;
}
bool operator<(const Rational& a, const Rational& b) {
    return a.numerator_ * b.denominator_ < b.numerator_ * a.denominator_;
}

namespace {

struct TickCandidate {
    Candidate value;
    BigInt ticks{0};
};
struct TickEvent {
    Event value;
    std::vector<TickCandidate> candidates;
};
struct TupletChoice {
    std::size_t event_index{0};
    std::size_t candidate_index{0};
    BigInt nominal_ticks{0};
    Candidate candidate;
};
struct TupletEdge {
    std::size_t to{0};
    int actual{3};
    int normal{2};
    BigInt sound_ticks{0};
    double log_score{0.0};
    std::vector<TupletChoice> choices;
    bool implicit{true};
};
struct PartialTuplet {
    BigInt nominal_ticks{0};
    double log_score{0.0};
    std::vector<TupletChoice> choices;
};

bool is_power_of_two(const BigInt& value) {
    return value > 0 && (value & (value - 1)) == 0;
}

std::vector<std::pair<int, int>> tuplet_ratios(int num, int den) {
    if (is_compound_meter(num, den)) return {{2,3}, {4,3}, {5,6}, {7,6}, {3,2}};
    return {{3,2}, {5,4}, {6,4}, {7,4}};
}

std::vector<std::vector<TupletEdge>> build_tuplet_edges(
    const std::vector<TickEvent>& events, const BigInt& grid,
    int meter_num, int meter_den, bool allow_implicit) {
    const std::size_t n = events.size();
    std::vector<std::vector<TupletEdge>> edges(n);
    const auto ratios = tuplet_ratios(meter_num, meter_den);
    constexpr std::size_t max_span = 7;

    for (std::size_t i = 0; i < n; ++i) {
        if (events[i].value.kind == "unclaimed" && !events[i].value.has_ink) continue;
        const std::size_t last = std::min(n, i + max_span);
        for (std::size_t j = i + 2; j <= last; ++j) {
            const bool explicit_ratio = events[i].value.tuplet &&
                                        events[i].value.tuplet->end_index == j;
            if (!explicit_ratio && !allow_implicit) continue;
            const std::size_t span = j - i;
            bool same_beam = !events[i].value.beam_group.empty();
            if (same_beam) {
                for (std::size_t k = i; k < j; ++k) {
                    if (events[k].value.beam_group != events[i].value.beam_group) {
                        same_beam = false;
                        break;
                    }
                }
            }

            std::vector<PartialTuplet> partials(1);
            for (std::size_t k = i; k < j; ++k) {
