// IDSR · port C++17 · semantica numerică JavaScript de care depinde logica (doar STL).
// Regula portului: orice calcul în virgulă mobilă se face în double, în aceeași ordine ca în JS; float apare DOAR ca
// stocare pentru Float32Array (rotunjirea la scriere e comportamentul JS). Funcțiile Math.* vin din <cmath> (D-C4).
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <algorithm>
#include <charconv>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <initializer_list>
#include <limits>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

namespace js {

constexpr double PI = 3.141592653589793;
constexpr double SQRT2 = 1.4142135623730951;
constexpr double INF = std::numeric_limits<double>::infinity();
constexpr double NaN = std::numeric_limits<double>::quiet_NaN();

// ------------------------------------------------------------------ adevăr / implicit (x || y pe numere)
inline bool truthy(double x) { return x != 0 && !std::isnan(x); }
inline double orv(double a, double b) { return truthy(a) ? a : b; }

// ------------------------------------------------------------------ Math.*
// Math.round: cel mai apropiat întreg, egalitatea spre +∞; păstrează −0
inline double round(double x) {
	if (!std::isfinite(x)) return x;
	double r = std::floor(x);
	if (x - r >= 0.5) r += 1;
	if (r == 0 && std::signbit(x)) return -0.0;
	return r;
}
inline double max2(double a, double b) {
	if (std::isnan(a) || std::isnan(b)) return NaN;
	if (a > b) return a;
	if (b > a) return b;
	return std::signbit(a) ? b : a; // +0 înaintea lui −0
}
inline double min2(double a, double b) {
	if (std::isnan(a) || std::isnan(b)) return NaN;
	if (a < b) return a;
	if (b < a) return b;
	return std::signbit(a) ? a : b; // −0 înaintea lui +0
}
inline double max(std::initializer_list<double> l) { double r = -INF; for (double v : l) r = max2(r, v); return r; }
inline double min(std::initializer_list<double> l) { double r = INF; for (double v : l) r = min2(r, v); return r; }
template <class C> inline double maxOf(const C& c) { double r = -INF; for (double v : c) r = max2(r, v); return r; }
template <class C> inline double minOf(const C& c) { double r = INF; for (double v : c) r = min2(r, v); return r; }
inline double abs(double x) { return std::fabs(x); }
inline double floor(double x) { return std::floor(x); }
inline double ceil(double x) { return std::ceil(x); }
inline double sqrt(double x) { return std::sqrt(x); }
// Math.hypot cu 2 argumente (toate apelurile din lines.js), ca în Node: pătratele normalizate la maxim, √ × maxim.
// Decizia D-C4 (a), 2026-12-08: std::hypot diferă cu ~1 ulp în 36% din apeluri și strică paritatea (circle.rms).
// Celelalte funcții Math.* rămân pe <cmath>.
inline double hypot(double a, double b) {
	const double x = std::fabs(a), y = std::fabs(b);
	if (std::isinf(x) || std::isinf(y)) return INF; // ±∞ câștigă și în fața lui NaN
	if (std::isnan(x) || std::isnan(y)) return NaN;
	const double m = x > y ? x : y;
	if (m == 0) return 0;
	const double p = x / m, q = y / m;
	return std::sqrt(p * p + q * q) * m;
}
// Math.hypot cu 3 argumente (nullVec din inspect.js): același algoritm ca mai sus, scris la aritatea lui — valorile
// normalizate la maxim, însumate compensat (Kahan; la 2 argumente compensarea e exact 0 și dă formula de sus), √ × maxim.
inline double hypot3(double a, double b, double c) {
	const double v[3] = {std::fabs(a), std::fabs(b), std::fabs(c)};
	bool nan = false; double m = 0;
	for (double x : v) { if (std::isnan(x)) nan = true; else if (x > m) m = x; }
	if (std::isinf(m)) return INF;
	if (nan) return NaN;
	if (m == 0) return 0;
	double sum = 0, comp = 0;
	for (double x : v) { const double n = x / m, s = n * n - comp, p = sum + s; comp = (p - sum) - s; sum = p; }
	return std::sqrt(sum) * m;
}
// atan2 / acos / cos: <cmath> diferă de V8 cu ~1 ulp pe o parte din argumente (elipsele din inspect). Decizia D-C5,
// 2026-12-08: rămân pe <cmath>; paritatea admite abaterea doar pe câmpurile continue (test/parity/view.js, LIBM_FIELDS).
inline double atan2(double y, double x) { return std::atan2(y, x); }
inline double atan(double x) { return std::atan(x); }
inline double acos(double x) { return std::acos(x); }
inline double cos(double x) { return std::cos(x); }
inline double sin(double x) { return std::sin(x); }
inline double tan(double x) { return std::tan(x); }
inline double exp(double x) { return std::exp(x); }
inline double log(double x) { return std::log(x); }
inline double cbrt(double x) { return std::cbrt(x); }
inline double sign(double x) { if (std::isnan(x)) return x; if (x > 0) return 1; if (x < 0) return -1; return x; }
// JS: a % b pe numere (restul cu semnul deîmpărțitului) = fmod
inline double mod(double a, double b) { return std::fmod(a, b); }

// ------------------------------------------------------------------ conversii întregi (x | 0, tablouri tipizate)
inline int32_t toInt32(double x) {
	if (x > -2147483649.0 && x < 2147483648.0) return (int32_t)x; // trunchiere (NaN nu trece de comparații)
	if (!std::isfinite(x)) return 0;
	double m = std::fmod(std::trunc(x), 4294967296.0);
	if (m < 0) m += 4294967296.0;
	return (int32_t)(uint32_t)m;
}
inline uint8_t toUint8(double x) { return (uint8_t)(toInt32(x) & 0xFF); }
inline int8_t toInt8(double x) { return (int8_t)(uint8_t)(toInt32(x) & 0xFF); }

// ------------------------------------------------------------------ Float32Array: stocare float, citire/scriere în double
struct F32Ref {
	float* p;
	operator double() const { return (double)*p; }
	F32Ref& operator=(double v) { *p = (float)v; return *this; }
	F32Ref& operator=(const F32Ref& o) { *p = *o.p; return *this; }
	F32Ref& operator+=(double v) { *p = (float)((double)*p + v); return *this; }
	F32Ref& operator-=(double v) { *p = (float)((double)*p - v); return *this; }
	F32Ref& operator*=(double v) { *p = (float)((double)*p * v); return *this; }
	F32Ref& operator/=(double v) { *p = (float)((double)*p / v); return *this; }
};
struct F32 {
	std::vector<float> v;
	F32() {}
	explicit F32(size_t n) : v(n, 0.0f) {}
	size_t size() const { return v.size(); }
	F32Ref operator[](size_t i) { return F32Ref{&v[i]}; }
	double operator[](size_t i) const { return (double)v[i]; }
	void fill(double x) { std::fill(v.begin(), v.end(), (float)x); }
};

// ------------------------------------------------------------------ sortări
// Array.prototype.sort cu comparator: stabilă (TimSort) ⇒ std::stable_sort cu „cmp(a, b) < 0”
template <class T, class F> inline void sortBy(std::vector<T>& a, F cmp) {
	std::stable_sort(a.begin(), a.end(), [&](const T& x, const T& y) { return cmp(x, y) < 0; });
}
// TypedArray.prototype.sort fără comparator: numeric, −0 înaintea lui +0, NaN la urmă
inline void sortNumeric(std::vector<double>& a) {
	std::sort(a.begin(), a.end(), [](double x, double y) {
		if (std::isnan(x)) return false;
		if (std::isnan(y)) return true;
		if (x == y) return std::signbit(x) && !std::signbit(y);
		return x < y;
	});
}

// ------------------------------------------------------------------ Map cu ordinea inserției (doar ce folosește portul)
template <class K, class V, class H = std::hash<K>> struct OMap {
	std::vector<std::pair<K, V>> items;
	std::unordered_map<K, size_t, H> idx;
	bool has(const K& k) const { return idx.count(k) > 0; }
	V* get(const K& k) { auto it = idx.find(k); return it == idx.end() ? nullptr : &items[it->second].second; }
	const V* get(const K& k) const { auto it = idx.find(k); return it == idx.end() ? nullptr : &items[it->second].second; }
	// Map.set: cheia existentă își păstrează locul
	V& set(const K& k, V v) {
		auto it = idx.find(k);
		if (it != idx.end()) { items[it->second].second = std::move(v); return items[it->second].second; }
		idx.emplace(k, items.size()); items.emplace_back(k, std::move(v)); return items.back().second;
	}
	// „if (!m.has(k)) m.set(k, V()); return m.get(k)”
	V& at(const K& k) {
		auto it = idx.find(k);
		if (it != idx.end()) return items[it->second].second;
		idx.emplace(k, items.size()); items.emplace_back(k, V()); return items.back().second;
	}
	size_t size() const { return items.size(); }
	void clear() { items.clear(); idx.clear(); }
};
// cheia „gx + ',' + gy” a unei grile (gx, gy întregi): aceeași identitate, fără șir
inline int64_t key2(double gx, double gy) { return (int64_t)(((uint64_t)(uint32_t)(int32_t)(int64_t)gx << 32) | (uint64_t)(uint32_t)(int32_t)(int64_t)gy); }

// ------------------------------------------------------------------ numere → text
// Number.prototype.toFixed(f): n cu n / 10^f − x cel mai aproape de 0; la egalitate, n mai mare (în modul)
inline std::string toFixed(double x, int f) {
	if (std::isnan(x)) return "NaN";
	if (!(std::fabs(x) < 1e21)) throw std::runtime_error("toFixed: |x| >= 1e21 neportat");
	double ax = std::fabs(x);
	bool tie = false;
	if (ax != 0) {
		int e = 0; double m = std::frexp(ax, &e);
		uint64_t M = (uint64_t)std::ldexp(m, 53);
		int E = e - 53, tz = __builtin_ctzll(M);
		tie = (E + tz + 1 + f) == 0; // 2·x·10^f e întreg impar ⇔ x e exact la jumătatea drumului
	}
	double v = tie ? std::nextafter(ax, INF) : ax;
	char buf[400];
	auto r = std::to_chars(buf, buf + sizeof(buf), v, std::chars_format::fixed, f);
	std::string s(buf, r.ptr);
	return (x < 0 ? "-" : "") + s;
}
inline double toFixedNum(double x, int f) { return std::strtod(toFixed(x, f).c_str(), nullptr); }
// cea mai scurtă reprezentare care se citește înapoi exact (JSON.parse reface același double)
inline std::string shortest(double x) {
	char buf[64];
	auto r = std::to_chars(buf, buf + sizeof(buf), x);
	return std::string(buf, r.ptr);
}
// Number::toString (ECMAScript): pentru textele din statistici
inline std::string numToString(double x) {
	if (std::isnan(x)) return "NaN";
	if (x == 0) return "0";
	if (std::isinf(x)) return x > 0 ? "Infinity" : "-Infinity";
	std::string sign = x < 0 ? "-" : "";
	char buf[64];
	auto r = std::to_chars(buf, buf + sizeof(buf), std::fabs(x), std::chars_format::scientific);
	std::string s(buf, r.ptr);
	size_t ep = s.find('e');
	std::string mant = s.substr(0, ep), digits;
	int exp10 = std::atoi(s.c_str() + ep + 1);
	for (char c : mant) if (c != '.') digits += c;
	int k = (int)digits.size(), n = exp10 + 1;
	if (k <= n && n <= 21) return sign + digits + std::string(n - k, '0');
	if (0 < n && n <= 21) return sign + digits.substr(0, n) + "." + digits.substr(n);
	if (-6 < n && n <= 0) return sign + "0." + std::string(-n, '0') + digits;
	std::string e = (n - 1 >= 0 ? "+" : "-") + std::to_string(std::abs(n - 1));
	if (k == 1) return sign + digits + "e" + e;
	return sign + digits.substr(0, 1) + "." + digits.substr(1) + "e" + e;
}

} // namespace js
