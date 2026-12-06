#pragma once

#include <boost/multiprecision/cpp_int.hpp>
#include <stdexcept>
#include <string>
#include <utility>

namespace bete::brain {
using BigInt = boost::multiprecision::cpp_int;
BigInt gcd(BigInt a, BigInt b);
BigInt lcm(const BigInt& a, const BigInt& b);

class Rational {
public:
    Rational();
    Rational(BigInt numerator, BigInt denominator = 1);
    static Rational parse(const std::string& value);
    static Rational from_ticks(const BigInt& ticks, const BigInt& grid);
    const BigInt& numerator() const noexcept { return numerator_; }
    const BigInt& denominator() const noexcept { return denominator_; }
    Rational add(const Rational& rhs) const;
    Rational sub(const Rational& rhs) const;
    Rational mul(const Rational& rhs) const;
    Rational div(const Rational& rhs) const;
    bool is_zero() const noexcept;
    double to_double() const;
    std::string str() const;
    friend bool operator==(const Rational& a, const Rational& b) noexcept;
    friend bool operator!=(const Rational& a, const Rational& b) noexcept { return !(a == b); }
    friend bool operator<(const Rational& a, const Rational& b);
    friend bool operator<=(const Rational& a, const Rational& b) { return a < b || a == b; }
    friend bool operator>(const Rational& a, const Rational& b) { return b < a; }
    friend bool operator>=(const Rational& a, const Rational& b) { return b <= a; }
private:
    BigInt numerator_;
    BigInt denominator_;
    void normalize();
};
} // namespace bete::brain
