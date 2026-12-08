// IDSR · port C++17 · STRATUL 4 — aritmetica exactă (decizia D-L1 a).
//
//   Rat    = fracție exactă n/d pe 64 de biți (d > 0, cmmdc(|n|, d) = 1, |n| ≤ 2^63 − 1). Fiecare operație calculează
//            rezultatul EXACT pe 128 de biți (__int128: produsele a două valori de 64 de biți încap, la fel suma a două
//            astfel de produse), îl reduce, apoi verifică dacă încape în 64 de biți. Dacă nu încape, aruncă Overflow:
//            verdictul devine „depășire-aritmetică”, explicit — niciodată un rezultat rotunjit sau trunchiat.
//            Regula e deci: o operație reușește exact atunci când rezultatul ei redus încape (fără dependență de calea
//            intermediară); tools/rat_check.cpp o verifică față de BigInt din Node (test/brain-cpp.js).
//   BigNat = număr natural oricât de mare (limbi de 32 de biți), doar pentru numărările de citiri / soluții, care pot
//            crește exponențial. Adunare, înmulțire, comparație, scriere zecimală.
// Doar STL, plus __int128 (extensie clang / gcc): fără el construcția se oprește aici, explicit.
#pragma once

#include <cstdint>
#include <stdexcept>
#include <string>
#include <vector>

#if !defined(__SIZEOF_INT128__)
#error "src/brain/rat.hpp cere __int128 (clang sau gcc) pentru produsele intermediare exacte"
#endif

namespace brain {

struct Overflow : std::runtime_error {
	explicit Overflow(const std::string& m) : std::runtime_error(m) {}
};

using i128 = __int128;
using u128 = unsigned __int128;

constexpr int64_t RAT_MAX = INT64_MAX; // |n| și d: cel mult 2^63 − 1 (fără INT64_MIN, ca −n să fie mereu exact)

inline u128 gcdU(u128 a, u128 b) { while (b) { const u128 t = a % b; a = b; b = t; } return a; }
inline std::string strI128(i128 v) {
	if (v == 0) return "0";
	const bool neg = v < 0;
	u128 u = neg ? (u128)(-v) : (u128)v;
	std::string s;
	while (u) { s.insert(s.begin(), (char)('0' + (int)(u % 10))); u /= 10; }
	return neg ? "-" + s : s;
}

class Rat {
public:
	Rat() = default;
	Rat(int64_t n) : n_(n), d_(1) { if (n == INT64_MIN) throw Overflow("depășire-aritmetică: -2^63"); }
	int64_t num() const { return n_; }
	int64_t den() const { return d_; }
	bool isZero() const { return n_ == 0; }
	int sign() const { return n_ > 0 ? 1 : n_ < 0 ? -1 : 0; }

	// n/d exact (pe 128 de biți), redus; Overflow dacă forma redusă nu încape în 64 de biți
	static Rat of(i128 n, i128 d) {
		if (d == 0) throw std::domain_error("împărțire la zero");
		if (d < 0) { n = -n; d = -d; }
		const u128 an = n < 0 ? (u128)(-n) : (u128)n;
		const u128 g = gcdU(an, (u128)d);
		const u128 rn = g ? an / g : an, rd = g ? (u128)d / g : (u128)d;
		if (rn > (u128)RAT_MAX || rd > (u128)RAT_MAX)
			throw Overflow("depășire-aritmetică: " + strI128(n < 0 ? -(i128)rn : (i128)rn) + "/" + strI128((i128)rd) + " nu încape în 64 de biți");
		Rat r;
		r.n_ = n < 0 ? -(int64_t)rn : (int64_t)rn;
		r.d_ = (int64_t)rd;
		return r;
	}
	// 2^−k (durata nominală a unui cap plin cu k grinzi); k ≥ 63 nu încape: Overflow
	static Rat pow2neg(int k) {
		if (k < 0) throw std::invalid_argument("pow2neg: exponent negativ");
		if (k > 62) throw Overflow("depășire-aritmetică: 2^-" + std::to_string(k) + " nu încape în 64 de biți");
		return of(1, (i128)((int64_t)1 << k));
	}
	// "n" sau "n/d" (zecimal, n cu „-” opțional, d > 0), redus. Regula: numărătorul și numitorul SCRISE încap fiecare în
	// 64 de biți (altfel Overflow), apoi fracția se reduce
	static Rat parse(const std::string& s) {
		size_t i = 0;
		const bool neg = i < s.size() && s[i] == '-';
		if (neg) i++;
		const auto digits = [&](u128& v) {
			const size_t i0 = i;
			v = 0;
			for (; i < s.size() && s[i] >= '0' && s[i] <= '9'; i++) {
				v = v * 10 + (u128)(s[i] - '0');
				if (v > (u128)RAT_MAX) throw Overflow("depășire-aritmetică: „" + s + "” nu încape în 64 de biți");
			}
			if (i == i0) throw std::invalid_argument("fracție invalidă: „" + s + "”");
		};
		u128 n = 0, d = 1;
		digits(n);
		if (i < s.size() && s[i] == '/') { i++; digits(d); }
		if (i != s.size()) throw std::invalid_argument("fracție invalidă: „" + s + "”");
		if (d == 0) throw std::domain_error("împărțire la zero: „" + s + "”");
		return of(neg ? -(i128)n : (i128)n, (i128)d);
	}
	std::string str() const { return std::to_string(n_) + (d_ == 1 ? "" : "/" + std::to_string(d_)); }

	friend Rat operator-(const Rat& x) { Rat r; r.n_ = -x.n_; r.d_ = x.d_; return r; }
	friend Rat operator+(const Rat& x, const Rat& y) {
		const int64_t g = (int64_t)gcdU((u128)x.d_, (u128)y.d_);
		return of((i128)x.n_ * (y.d_ / g) + (i128)y.n_ * (x.d_ / g), (i128)(x.d_ / g) * y.d_);
	}
	friend Rat operator-(const Rat& x, const Rat& y) { return x + (-y); }
	friend Rat operator*(const Rat& x, const Rat& y) { return of((i128)x.n_ * y.n_, (i128)x.d_ * y.d_); }
	friend Rat operator/(const Rat& x, const Rat& y) {
		if (y.n_ == 0) throw std::domain_error("împărțire la zero");
		return of((i128)x.n_ * y.d_, (i128)x.d_ * y.n_);
	}
	// comparația exactă: a/b ? c/d ⇔ a·d ? c·b (produse sub 2^126, fără depășire)
	friend int cmp(const Rat& x, const Rat& y) {
		const i128 l = (i128)x.n_ * y.d_, r = (i128)y.n_ * x.d_;
		return l < r ? -1 : l > r ? 1 : 0;
	}
	friend bool operator==(const Rat& x, const Rat& y) { return x.n_ == y.n_ && x.d_ == y.d_; }
	friend bool operator!=(const Rat& x, const Rat& y) { return !(x == y); }
	friend bool operator<(const Rat& x, const Rat& y) { return cmp(x, y) < 0; }
	friend bool operator>(const Rat& x, const Rat& y) { return cmp(x, y) > 0; }
	friend bool operator<=(const Rat& x, const Rat& y) { return cmp(x, y) <= 0; }
	friend bool operator>=(const Rat& x, const Rat& y) { return cmp(x, y) >= 0; }

private:
	int64_t n_ = 0, d_ = 1;
};

// Suma exactă a mai multor fracții (totalul unei măsuri). Sumele parțiale stau pe 128 de biți, reduse la fiecare pas, iar
// încadrarea în 64 de biți se cere doar REZULTATULUI: o sumă parțială mare (ex. 2^−62 + 2) nu face depășire dacă totalul
// redus încape (2^−62 + 2 + 2^−62 = (2^62 + 1)/2^61). Astfel totalul nu depinde de ordinea termenilor — deci nici de
// sensul de parcurgere al portativului —, cu o singură rezervă, explicită: o sumă parțială peste 2^127 (cu numitori mari
// și primi între ei) e tot „depășire-aritmetică”.
class RatSum {
public:
	void add(const Rat& x) {
		const i128 g = (i128)gcdU((u128)d_, (u128)x.den());
		const i128 xg = (i128)x.den() / g, dg = d_ / g;
		i128 a, b, n, d;
		if (__builtin_mul_overflow(n_, xg, &a) || __builtin_mul_overflow((i128)x.num(), dg, &b) || __builtin_add_overflow(a, b, &n) || __builtin_mul_overflow(d_, xg, &d) || n == MIN128)
			throw Overflow("depășire-aritmetică: o sumă parțială trece de 2^127");
		const i128 r = (i128)gcdU(n < 0 ? (u128)(-n) : (u128)n, (u128)d); // ≥ 1: d ≥ 1
		n_ = n / r; d_ = d / r;
	}
	Rat value() const { return Rat::of(n_, d_); }
	// (cheie de dicționar în căutarea exactă: ordinea e STRUCTURALĂ — pe forma redusă (n, d) —, nu numerică; egalitatea e
	// însă exactă, pentru că forma redusă e unică)
	friend bool operator<(const RatSum& a, const RatSum& b) { return a.n_ < b.n_ || (a.n_ == b.n_ && a.d_ < b.d_); }
	friend bool operator==(const RatSum& a, const RatSum& b) { return a.n_ == b.n_ && a.d_ == b.d_; }

private:
	static constexpr i128 MIN128 = -(i128)(((u128)1 << 127) - 1) - 1;
	i128 n_ = 0, d_ = 1;
};

class BigNat {
public:
	BigNat(uint64_t x = 0) { while (x) { v_.push_back((uint32_t)x); x >>= 32; } }
	static BigNat parse(const std::string& s) {
		if (s.empty()) throw std::invalid_argument("număr natural invalid: „”");
		BigNat r;
		for (char c : s) {
			if (c < '0' || c > '9') throw std::invalid_argument("număr natural invalid: „" + s + "”");
			r.mulSmall(10); r.addSmall((uint32_t)(c - '0'));
		}
		return r;
	}
	bool isZero() const { return v_.empty(); }
	bool isOne() const { return v_.size() == 1 && v_[0] == 1; }
	friend BigNat operator+(const BigNat& a, const BigNat& b) {
		BigNat r;
		const size_t n = a.v_.size() > b.v_.size() ? a.v_.size() : b.v_.size();
		uint64_t c = 0;
		for (size_t i = 0; i < n; i++) {
			c += (uint64_t)(i < a.v_.size() ? a.v_[i] : 0) + (i < b.v_.size() ? b.v_[i] : 0);
			r.v_.push_back((uint32_t)c); c >>= 32;
		}
		if (c) r.v_.push_back((uint32_t)c);
		return r;
	}
	friend BigNat operator*(const BigNat& a, const BigNat& b) {
		if (a.isZero() || b.isZero()) return BigNat();
		std::vector<uint64_t> t(a.v_.size() + b.v_.size() + 1, 0);
		for (size_t i = 0; i < a.v_.size(); i++) {
			uint64_t c = 0;
			for (size_t j = 0; j < b.v_.size(); j++) {
				const uint64_t p = (uint64_t)a.v_[i] * b.v_[j] + (uint32_t)t[i + j] + c; // < 2^64
				t[i + j] = (uint32_t)p; c = p >> 32;
			}
			size_t k = i + b.v_.size();
			while (c) { const uint64_t p = (uint32_t)t[k] + c; t[k] = (uint32_t)p; c = p >> 32; k++; }
		}
		BigNat r;
		for (uint64_t x : t) r.v_.push_back((uint32_t)x);
		r.trim();
		return r;
	}
	friend int cmp(const BigNat& a, const BigNat& b) {
		if (a.v_.size() != b.v_.size()) return a.v_.size() < b.v_.size() ? -1 : 1;
		for (size_t i = a.v_.size(); i-- > 0;) if (a.v_[i] != b.v_[i]) return a.v_[i] < b.v_[i] ? -1 : 1;
		return 0;
	}
	friend bool operator==(const BigNat& a, const BigNat& b) { return cmp(a, b) == 0; }
	std::string str() const {
		if (v_.empty()) return "0";
		BigNat q = *this;
		std::vector<uint32_t> parts; // cifre în baza 10^9, de la cea mai puțin semnificativă
		while (!q.isZero()) parts.push_back(q.divSmall(1000000000u));
		std::string s = std::to_string(parts.back());
		for (size_t i = parts.size() - 1; i-- > 0;) { std::string p = std::to_string(parts[i]); s += std::string(9 - p.size(), '0') + p; }
		return s;
	}

private:
	std::vector<uint32_t> v_; // little-endian, fără zerouri la capăt; zero = gol
	void trim() { while (!v_.empty() && v_.back() == 0) v_.pop_back(); }
	void mulSmall(uint32_t m) { uint64_t c = 0; for (auto& x : v_) { c += (uint64_t)x * m; x = (uint32_t)c; c >>= 32; } if (c) v_.push_back((uint32_t)c); }
	void addSmall(uint32_t a) { uint64_t c = a; for (size_t i = 0; c && i < v_.size(); i++) { c += v_[i]; v_[i] = (uint32_t)c; c >>= 32; } if (c) v_.push_back((uint32_t)c); }
	uint32_t divSmall(uint32_t m) { uint64_t r = 0; for (size_t i = v_.size(); i-- > 0;) { const uint64_t cur = (r << 32) | v_[i]; v_[i] = (uint32_t)(cur / m); r = cur % m; } trim(); return (uint32_t)r; }
};

} // namespace brain
