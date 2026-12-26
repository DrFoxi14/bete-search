/* engine2 · preambulul: cheia, armura și cifrele metrului, citite din cerneală, fără note și fără metru presupus.
   Fiecare bucată de cerneală a portativului e comparată (Chamfer în ambele sensuri, pe cutia ei normată) cu desenele
   semnelor posibile, trase cu penița; mărimea și treapta, în spații ale portativului, hotărăsc ce poate fi. */
#include "core.hpp"

#include <cstdlib>
#include <cstring>
#include <map>
#include <set>
#include <string>

namespace e2 {

using Line = std::vector<Pt>;

static double toSeg(Pt q, Pt a, Pt b) { const Pt d = b - a; const double L = dot(d, d), t = L > 0 ? std::max(0.0, std::min(1.0, dot(q - a, d) / L)) : 0; return norm(q - a - d * t); }
static Ideal ideal(char cls, const std::vector<Line>& ls, double pen) {
	Ideal I; I.cls = cls;
	double x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
	for (const Line& l : ls) for (Pt p : l) { x0 = std::min(x0, p.x - pen); x1 = std::max(x1, p.x + pen); y0 = std::min(y0, p.y - pen); y1 = std::max(y1, p.y + pen); }
	I.w = x1 - x0; I.h = y1 - y0;
	for (int t = 0; t < GT; t++) for (int x = 0; x < GX; x++) {
		int on = 0;
		for (int a = 0; a < 3; a++) for (int b = 0; b < 3; b++) {
			const Pt q{x0 + (x + (a + 0.5) / 3) / GX * I.w, y0 + (t + (b + 0.5) / 3) / GT * I.h};
			bool in = false;
			for (const Line& l : ls) for (size_t k = 0; k + 1 < l.size() && !in; k++) in = toSeg(q, l[k], l[k + 1]) <= pen;
			on += in;
		}
		I.r.on[(size_t)(t * GX + x)] = (uint8_t)(on * 255 / 9);
		I.sum += on / 9.0;
	}
	I.r.finish();
	return I;
}
static const std::vector<Ideal>& ideals() {
	static const std::vector<Ideal> all = [] {
		const double p = 0.11;
		std::vector<Ideal> v;
		auto add = [&](char c, std::vector<Line> l) { v.push_back(ideal(c, l, p)); };
		add('#', {{{0.3, 0.25}, {0.3, 2.8}}, {{0.75, 0}, {0.75, 2.55}}, {{0, 1.05}, {1.05, 0.75}}, {{0, 2.05}, {1.05, 1.75}}});
		add('#', {{{0.55, 0.2}, {0.25, 2.2}}, {{1.1, 0}, {0.8, 2}}, {{0.1, 0.85}, {1.4, 0.7}}, {{0, 1.5}, {1.3, 1.35}}});
		add('#', {{{0.75, 0}, {0.4, 1.5}}, {{1.35, 0}, {1, 1.5}}, {{0.1, 0.65}, {1.9, 0.4}}, {{0, 1.15}, {1.75, 0.95}}});
		add('b', {{{0, 0}, {0, 2.4}}, {{0, 1.45}, {0.35, 1.15}, {0.75, 1.25}, {0.75, 1.65}, {0.4, 2.1}, {0, 2.4}}});
		add('b', {{{0, 0}, {0.1, 1.9}}, {{0.05, 1.2}, {0.45, 1}, {0.75, 1.2}, {0.65, 1.6}, {0.1, 1.9}}});
		add('n', {{{0, 0}, {0, 1.95}, {0.7, 1.65}}, {{0, 1.1}, {0.7, 0.85}, {0.7, 2.8}}});
		add('0', {{{0.5, 0}, {0.12, 0.3}, {0, 1}, {0.12, 1.7}, {0.5, 2}, {0.88, 1.7}, {1, 1}, {0.88, 0.3}, {0.5, 0}}});
		add('1', {{{0, 0.45}, {0.4, 0}, {0.4, 2}}});
		add('2', {{{0.05, 0.4}, {0.3, 0.05}, {0.75, 0}, {1, 0.45}, {0.7, 1.05}, {0, 1.95}, {1.1, 1.95}}});
		add('3', {{{0.05, 0.25}, {0.45, 0}, {0.9, 0.2}, {0.85, 0.7}, {0.4, 0.92}, {0.95, 1.2}, {0.95, 1.7}, {0.5, 2}, {0, 1.75}}});
		add('3', {{{0, 0.05}, {0.95, 0}, {0.4, 0.8}, {0.95, 1.15}, {0.9, 1.7}, {0.4, 2}, {0, 1.85}}});
		add('3', {{{0.35, 0.35}, {0.65, 0}, {1.1, 0}, {1.2, 0.4}, {0.6, 0.9}, {0.95, 1.2}, {0.8, 1.75}, {0.3, 2}, {0, 1.6}}}); // cursiv
		add('4', {{{0.8, 2}, {0.8, 0}, {0, 1.4}, {1.15, 1.4}}});
		add('4', {{{0.1, 0}, {0, 0.95}, {1.05, 0.9}}, {{0.85, 0.1}, {0.8, 2}}});
		add('4', {{{0.5, 0}, {0, 1.25}, {1.05, 1.2}}, {{0.7, 0.7}, {0.65, 2}}});
		add('5', {{{1, 0}, {0.15, 0}, {0.1, 0.85}, {0.6, 0.75}, {1, 1.2}, {0.85, 1.75}, {0.4, 2}, {0, 1.8}}});
		add('6', {{{0.85, 0}, {0.35, 0.35}, {0.03, 1.05}, {0.1, 1.75}, {0.5, 2}, {0.95, 1.7}, {0.85, 1.15}, {0.45, 1.05}, {0.05, 1.4}}});
		add('7', {{{0, 0.05}, {1, 0}, {0.4, 2}}});
		add('1', {{{0, 0.45}, {0.55, 0}, {0.55, 2}}, {{0.1, 2}, {1, 2}}}); // (numai pentru numărul voltei)
		add('1', {{{0, 0.5}, {0.4, 0}, {0.4, 2}}});
		add('8', {{{0.5, 0.95}, {0.1, 0.6}, {0.2, 0.1}, {0.7, 0}, {0.92, 0.4}, {0.5, 0.95}, {0.02, 1.45}, {0.2, 1.95}, {0.75, 2}, {1, 1.5}, {0.5, 0.95}}});
		add('T', {{{0, 0.45}, {0.4, 0}, {0.4, 2}}, {{0.95, 0.4}, {1.2, 0.05}, {1.65, 0}, {1.9, 0.45}, {1.6, 1.05}, {0.9, 1.95}, {2, 1.95}}}); // 12
		add('9', {{{0.9, 0.55}, {0.6, 0.95}, {0.12, 0.8}, {0.08, 0.25}, {0.5, 0}, {0.88, 0.25}, {0.92, 0.9}, {0.65, 2}}});
		add('C', {{{1.1, 0.4}, {0.75, 0}, {0.25, 0.2}, {0, 1}, {0.25, 1.8}, {0.75, 2}, {1.1, 1.6}}});
		add('|', {{{1.1, 0.9}, {0.75, 0.5}, {0.25, 0.7}, {0, 1.5}, {0.25, 2.3}, {0.75, 2.5}, {1.1, 2.1}}, {{0.6, 0}, {0.6, 3}}});
		add('F', {{{0.35, 1.05}, {0.1, 0.8}, {0.3, 0.3}, {1, 0}, {1.7, 0.35}, {1.85, 1.1}, {1.5, 2.1}, {0.7, 2.9}, {0, 3.3}}});
		add('F', {{{0, 0.5}, {0.5, 0}, {1.2, 0.15}, {1.5, 1}, {1.2, 2.1}, {0.3, 3.3}}});
		add('A', {{{0.1, 0}, {0.1, 4}}, {{0.65, 0}, {0.65, 4}}, {{1.1, 0.8}, {1.25, 0.1}, {1.9, 0.1}, {2.2, 0.8}, {1.9, 1.6}, {1.25, 1.6}, {0.8, 2}, {1.25, 2.4}, {1.9, 2.4}, {2.2, 3.2}, {1.9, 3.9}, {1.25, 3.9}, {1.1, 3.2}}});
		add('A', {{{0, 0}, {0, 4}}, {{0.6, 0.1}, {0.6, 3.9}}, {{0.5, 0.1}, {1.5, 0.2}, {1.9, 1}, {1.5, 1.7}, {0.6, 1.95}, {1.6, 2.3}, {2, 3}, {1.6, 3.7}, {0.4, 4}}});
		add('A', {{{0, 0}, {0, 4}}, {{0, 0.1}, {1.1, 0.2}, {1.5, 1}, {1.1, 1.7}, {0.2, 1.95}, {1.3, 2.3}, {1.7, 3}, {1.3, 3.7}, {0, 4}}});
		add('A', {{{0, 0}, {0, 4}}, {{0.6, 0}, {0.6, 4}}, {{1.6, 0.2}, {1.4, 1.4}, {0.6, 2}, {1.4, 2.6}, {1.6, 3.9}}});
		add('G', {{{1.3, 4.3}, {1, 4.6}, {1, 5}, {1.4, 5.3}, {1.9, 5.1}, {2.1, 4.6}, {1.8, 4.1}, {1.2, 3.9}, {0.5, 4.2}, {0.1, 4.9}, {0.4, 5.6}, {1.3, 5.9}, {2.2, 5.6}, {2.5, 4.9}, {2.2, 4}, {1.4, 3.7}, {0.4, 4.2}}, {{0.1, 4.7}, {0.6, 3.3}, {1.7, 2}, {1.9, 0.8}, {1.6, 0}, {1.1, 0.6}, {1, 1.6}, {1.6, 6.3}, {1.2, 7}, {0.6, 6.8}}});
		add('G', {{{1.1, 4.4}, {1.5, 3.9}, {2.1, 4.3}, {2, 5}, {1.2, 5.4}, {0.3, 5}, {0.1, 4.2}, {0.6, 3.1}, {1.5, 1.8}, {1.8, 0.7}, {1.5, 0}, {1.1, 0.6}, {1.1, 2}, {1.4, 7}}});
		// pauzele (de pătrime, de optime cu un cârlig, cu două, cu trei), tipărite și scrise de mână
		add('q', {{{0.3, 0}, {0.85, 0.75}, {0.45, 1.25}, {1, 2}, {0.35, 1.95}, {0.3, 2.4}, {0.65, 2.8}}, {{0.5, 0.35}, {0.75, 0.75}, {0.55, 1.1}}});
		add('q', {{{0.2, 0}, {0.75, 0.7}, {0.2, 1.2}, {0.8, 1.9}, {0.2, 1.9}, {0.25, 2.4}, {0.6, 2.7}}});
		add('e', {{{0.1, 0.25}, {0.25, 0.45}, {0.6, 0.4}, {0.95, 0.1}, {0.5, 1.75}}, {{0.15, 0.2}, {0.25, 0.25}, {0.2, 0.35}}});
		add('e', {{{0, 0}, {0.3, 0.35}, {0.85, 0.1}, {0.35, 1.7}}});
		add('s', {{{0.4, 0.25}, {0.55, 0.45}, {0.9, 0.4}, {1.25, 0.1}, {0.5, 2.75}}, {{0.1, 1.25}, {0.25, 1.45}, {0.6, 1.4}, {0.95, 1.1}}, {{0.45, 0.2}, {0.5, 0.35}}, {{0.15, 1.2}, {0.2, 1.35}}});
		add('t', {{{0.6, 0.25}, {0.75, 0.45}, {1.1, 0.4}, {1.45, 0.1}, {0.5, 3.75}}, {{0.35, 1.25}, {0.5, 1.45}, {0.85, 1.4}, {1.2, 1.1}}, {{0.1, 2.25}, {0.25, 2.45}, {0.6, 2.4}, {0.95, 2.1}}});
		return v;
	}();
	return all;
}

struct Ink { double u0 = 1e9, u1 = -1e9, p0 = 1e9, p1 = -1e9, n = 0; std::vector<int> px; double w() const { return u1 - u0; } double h() const { return p1 - p0; } double mid() const { return (p0 + p1) / 2; } }; // o bucată de cerneală, în u și trepte ale portativului
struct Glyph { char cls = 0; double e = 1e9, at = 0; Ink ink; std::vector<int> of; }; // un semn: felul, costul, treapta lui, bucățile din care e făcut

struct Reader {
	const Page& P; const Staff& st;
	std::vector<Ink> ink;
	const int W = P.W;
	double uAt(double x) const { return (x - st.x0) / st.S; }
	double pAt(double x, double y) const { const double a = st.yAt(0, x), b = st.yAt(4, x); return 4 * (y - a) / (b - a); }
	Ink of(const std::vector<int>& px) const {
		Ink c; c.px = px; c.n = (double)px.size() / (st.S * st.S);
		for (int i : px) { const double u = uAt(i % W), p = pAt(i % W, i / W); c.u0 = std::min(c.u0, u); c.u1 = std::max(c.u1, u); c.p0 = std::min(c.p0, p); c.p1 = std::max(c.p1, p); }
		return c;
	}
	static void join(Ink& a, const Ink& b) { a.u0 = std::min(a.u0, b.u0); a.u1 = std::max(a.u1, b.u1); a.p0 = std::min(a.p0, b.p0); a.p1 = std::max(a.p1, b.p1); a.n += b.n; a.px.insert(a.px.end(), b.px.begin(), b.px.end()); }
	// costul fiecărui semn dintre cele cerute: aria nepotrivită (Chamfer) din toată cerneala, plus proporția cutiei
	// desenul bucății, pe cutia ei normată
	Cell cast(const Ink& k, int& w, int& h, double& sum) const {
		int x0 = W, x1 = -1, y0 = 1 << 30, y1 = -1;
		for (int i : k.px) { x0 = std::min(x0, i % W); x1 = std::max(x1, i % W); y0 = std::min(y0, i / W); y1 = std::max(y1, i / W); }
		w = x1 - x0 + 1; h = y1 - y0 + 1;
		Mask m((size_t)w * h, 0);
		for (int i : k.px) m[(size_t)(i / W - y0) * w + i % W - x0] = 1;
		return cellOf(m, w, h, sum);
	}
	bool mine = true; // (și exemplarele scribului)
	std::map<char, double> look(const Ink& k, const char* among) const {
		int w = 1, h = 1; double sum = 0;
		const Cell c = cast(k, w, h, sum);
		std::map<char, double> best;
		// (desenele știute, apoi ale scribului însuși, dacă îl cunoaștem: scrisul lui, numai când seamănă limpede cu el)
		for (const std::vector<Ideal>* from : {&ideals(), &P.own}) for (const Ideal& I : *from) if (std::strchr(among, I.cls)) {
			const double e = unlike(c, sum, (double)w / h, I);
			if (from == &P.own && (!mine || e > I.far)) continue;
			auto it = best.emplace(I.cls, e).first;
			it->second = std::min(it->second, e);
		}
		return best;
	}
	// scribul are o cerneală la fel, despre care se știe că nu e un semn, iar niciun semn nu-i seamănă mai mult
	bool none(const Ink& k) const { const auto l = look(k, "-#bn"); const auto z = l.find('-'); return z != l.end() && std::all_of(l.begin(), l.end(), [&](const std::pair<const char, double>& o) { return o.first == '-' || o.second > z->second + 0.04; }); }
	// grupurile de bucăți vecine care conțin bucata i (un semn poate fi rupt în cel mult 4)
	std::vector<std::vector<int>> groups(int i, const std::vector<char>& used, double w, double h) const {
		std::vector<std::vector<int>> all{{i}};
		for (size_t q = 0; q < all.size() && all.size() < 40; q++) if (all[q].size() < 4) {
			Ink c = ink[(size_t)all[q][0]];
			for (size_t z = 1; z < all[q].size(); z++) join(c, ink[(size_t)all[q][z]]);
			for (int j = 0; j < (int)ink.size(); j++) {
				const Ink& b = ink[(size_t)j];
				if (used[(size_t)j] || std::find(all[q].begin(), all[q].end(), j) != all[q].end() || b.u0 > c.u1 + 0.5 || b.u1 < c.u0 - 0.5 || b.p0 > c.p1 + 0.6 || b.p1 < c.p0 - 0.6) continue;
				if (std::max(b.u1, c.u1) - std::min(b.u0, c.u0) > w || std::max(b.p1, c.p1) - std::min(b.p0, c.p0) > h) continue;
				std::vector<int> g = all[q]; g.push_back(j); std::sort(g.begin(), g.end());
				if (std::find(all.begin(), all.end(), g) == all.end()) all.push_back(g);
			}
		}
		return all;
	}
	Ink merge(const std::vector<int>& g) const { Ink c = ink[(size_t)g[0]]; for (size_t z = 1; z < g.size(); z++) join(c, ink[(size_t)g[z]]); return c; }
	static double off(double v, double lo, double hi) { return v < lo ? lo - v : v > hi ? v - hi : 0; }

	// cheia do are la stânga o bară plină, cât toată înălțimea ei: cât din înălțime umple cea mai plină coloană din jumătatea stângă
	double wall(const Ink& c) const {
		const int nu = std::max(1, (int)(c.w() / 0.12)), np = std::max(1, (int)(c.h() / 0.12));
		std::vector<char> at((size_t)(nu * np), 0);
		for (int q : c.px) at[(size_t)(std::min(nu - 1, std::max(0, (int)((uAt(q % W) - c.u0) / c.w() * nu))) * np + std::min(np - 1, std::max(0, (int)((pAt(q % W, q / W) - c.p0) / c.h() * np))))] = 1;
		double best = 0;
		for (int i = 0; 2 * i < nu; i++) best = std::max(best, (double)std::count(at.begin() + i * np, at.begin() + (i + 1) * np, 1) / np);
		return best;
	}
	std::vector<Glyph> clefs() const {
		std::map<char, Glyph> best;
		std::vector<char> no(ink.size(), 0);
		for (int i = 0; i < (int)ink.size(); i++) if (ink[(size_t)i].u0 < 3.5) for (const auto& g : groups(i, no, 3.6, 9)) {
			const Ink c = merge(g);
			if (c.h() < 1.8 || c.n < 0.5) continue;
			double left = 0; // (cerneala din stânga ori din cutia lui, rămasă pe dinafară)
			for (int j = 0; j < (int)ink.size(); j++) if (std::find(g.begin(), g.end(), j) == g.end() && ink[(size_t)j].u1 < c.u1 - 0.2 && ink[(size_t)j].p1 > 0 && ink[(size_t)j].p0 < 4) left += ink[(size_t)j].n;
			auto l = look(c, "FAG");
			int dots = 0;
			for (const Ink& d : ink) if (d.n < 0.35 && d.w() < 0.8 && d.h() < 0.8 && d.u0 > c.u1 - 0.3 && d.u0 < c.u1 + 1.6 && d.p1 > 0 && d.p0 < 2) dots |= d.mid() < 1 ? 1 : 2;
			l['F'] += 0.2 * (off(c.h(), 2.2, 4) + off(c.p0, -0.6, 0.8) + off(c.w(), 1.2, 2.6)) + (dots == 3 ? -0.05 : dots ? 0 : 0.05);
			l['A'] += 0.2 * (off(c.h(), 3.2, 4.8) + off(c.w(), 1, 2.6) + off(std::fabs(c.mid() - std::round(c.mid())), 0, 0.25)) + 0.4 * off(wall(c), 0.75, 1);
			l['G'] += 0.2 * (off(c.h(), 4.8, 8.5) + off(c.w(), 1.2, 3.2) + off(c.p0, -3, 1) + off(c.p1, 4.2, 7));
			for (const auto& z : l) { const double e = z.second + 0.1 * std::min(2.0, left); if (e < best[z.first].e) best[z.first] = {z.first, e, z.first == 'A' ? std::round(c.mid()) : 0, c, g}; }
		}
		std::vector<Glyph> v;
		for (auto& b : best) v.push_back(b.second);
		std::sort(v.begin(), v.end(), [](const Glyph& a, const Glyph& b) { return a.e < b.e; });
		return v;
	}
	// un semn de armură (diez ori bemol), cu treapta lui: mijlocul diezului, burta bemolului (jumătatea lui din dreapta cozii)
	Glyph sign(const Ink& c, char kind) const {
		Glyph o; o.cls = kind; o.ink = c; o.at = c.mid();
		if (c.h() < 1 || c.h() > 4.2 || c.w() < 0.35 || c.w() > 2.6) return o;
		const char among[2] = {kind, 0};
		o.e = look(c, among)[kind] + 0.2 * (kind == '#' ? off(c.h(), 1.3, 3.9) + off(c.w(), 0.8, 2.1) : off(c.h(), 1.3, 3.2) + off(c.w(), 0.4, 1.5));
		if (kind == 'b') {
			double lo = 1e9, hi = -1e9;
			for (int i : c.px) if (uAt(i % W) > c.u0 + 0.55 * c.w()) { const double p = pAt(i % W, i / W); lo = std::min(lo, p); hi = std::max(hi, p); }
			if (hi > lo) o.at = (lo + hi) / 2;
		}
		return o;
	}
	// metrul care începe cu bucata i: două cifre una peste alta (deasupra și dedesubtul liniei din mijloc), ori C / C tăiat
	struct Time { std::map<std::string, double> e; Ink ink; std::vector<int> of; double best = 1e9; };
	Time time(int i, const std::vector<char>& used) const {
		Time T;
		auto keep = [&](const std::map<std::string, double>& e, const Ink& c, const std::vector<int>& of) { double b = 1e9; for (const auto& z : e) b = std::min(b, z.second); if (b < T.best) T = {e, c, of, b}; };
		auto stack = [&](const Ink& a, const Ink& b, const std::vector<int>& of) {
			const double g = 0.2 * (off(a.h(), 1.1, 2.4) + off(b.h(), 1.1, 2.4) + off(a.mid(), 0.6, 1.4) + off(b.mid(), 2.6, 3.5) + off(std::fabs(a.u0 + a.u1 - b.u0 - b.u1) / 2, 0, 0.5) + off(a.w(), 0, 1.6) + off(b.w(), 0, 1.6));
			if (g > 0.15) return;
			auto n = look(a, "23456789T"), d = look(b, "248");
			n['T'] += 0.5 * off(a.w(), 1.4, 3); // (12: două cifre una lângă alta, late cât două)
			std::map<std::string, double> e;
			for (const auto& x : n) for (const auto& y : d) if (y.first == '2' ? x.first <= '4' : y.first == '4' ? x.first != '8' : x.first != '2' && x.first != '4' && x.first != '8') e[(x.first == 'T' ? std::string("12") : std::string(1, x.first)) + "/" + y.first] = (x.second + y.second) / 2 + g + 0.01 * ((double)of.size() - 2);
			Ink c = a; join(c, b); keep(e, c, of);
		};
		const auto gs = groups(i, used, 2.4, 2.6);
		for (const auto& g : gs) {
			const Ink a = merge(g);
			if (a.h() >= 1.2 && a.h() <= 3.6 && std::fabs(a.mid() - 2) < 0.6) {
				const auto l = look(a, "C|");
				keep({{"C", l.at('C') + 0.2 * (off(a.h(), 1.3, 2.4) + off(a.w(), 0.8, 2) + off(std::fabs(a.mid() - 2), 0, 0.2))}, {"C|", l.at('|') + 0.2 * (off(a.h(), 2, 3.6) + off(a.w(), 0.8, 2) + off(std::fabs(a.mid() - 2), 0, 0.2))}}, a, g);
			}
			if (a.mid() < 0.4 || a.mid() > 3.7 || a.h() < 0.9) continue;
			std::vector<char> u2 = used; for (int q : g) u2[(size_t)q] = 1;
			for (int j = 0; j < (int)ink.size(); j++) if (!u2[(size_t)j] && std::fabs(ink[(size_t)j].u0 + ink[(size_t)j].u1 - a.u0 - a.u1) < 3 && ink[(size_t)j].p0 > -1 && ink[(size_t)j].p1 < 5) for (const auto& h : groups(j, u2, 2.4, 2.6)) {
				const Ink b = merge(h);
				if (b.h() < 0.9) continue;
				std::vector<int> of = g; of.insert(of.end(), h.begin(), h.end());
				if (a.mid() < b.mid()) stack(a, b, of); else stack(b, a, of);
			}
		}
		// (cifrele s-au atins, ori una e ruptă în bucăți: tot grupul, tăiat la linia din mijloc)
		for (const auto& g : groups(i, used, 2.4, 5)) {
			const Ink c = merge(g);
			if (c.h() > 3 && c.h() < 5 && c.w() < 2) for (double cut = 1.7; cut <= 2.31; cut += 0.1) {
				std::vector<int> up, dn;
				for (int q : c.px) (pAt(q % W, q / W) < cut ? up : dn).push_back(q);
				if (!up.empty() && !dn.empty()) stack(of(up), of(dn), g);
			}
		}
		return T;
	}
	// semnul care începe cu bucata i, la locul lui din armură: grupul de bucăți care seamănă cel mai bine; dacă semnele
	// s-au atins, tăietura care îl desprinde (restul rămâne o bucată nouă)
	Glyph signAt(int i, const std::vector<char>& used, char kind, int n, double shift, Ink* rest) const;
};
static std::string clefName(char cls, double at) { static const char* DO[5] = {"", "do4", "do3", "do2", "do1"}; return cls == 'G' ? "sol" : cls == 'F' ? "fa" : DO[(int)at]; }
static const double SHARP[7] = {0, 1.5, -0.5, 1, 2.5, 0.5, 2}, FLAT[7] = {2, 0.5, 2.5, 1, 3, 1.5, 3.5}; // locul fiecărui semn în cheia sol
static double seat(char cls, int n, double shift, double at) { // cât de departe e semnul de locul lui (octava e la alegerea scribului: 3½ trepte)
	double d = at - (cls == 'b' ? FLAT[n] : SHARP[n]) - shift;
	return std::fabs(d - 3.5 * std::round(d / 3.5));
}

Glyph Reader::signAt(int i, const std::vector<char>& used, char kind, int n, double shift, Ink* rest) const {
	Glyph b;
	for (const auto& g : groups(i, used, 2.6, 4.2)) { Glyph o = sign(merge(g), kind); o.e += 0.02 * ((double)g.size() - 1) + 0.4 * seat(kind, n, shift, o.at); if (o.e < b.e) { b = o; b.of = g; } }
	const Ink& c = ink[(size_t)i];
	rest->px.clear();
	if (b.e > 0.4 && c.w() > 1.3) for (double cut = c.u0 + 0.6; cut < c.u1 - 0.3; cut += 0.1) {
		std::vector<int> l, r;
		for (int q : c.px) (uAt(q % W) < cut ? l : r).push_back(q);
		if (l.empty() || r.empty()) continue;
		Glyph o = sign(of(l), kind);
		o.e += 0.1 + 0.4 * seat(kind, n, shift, o.at);
		if (o.e < b.e) { b = o; b.of = {i}; *rest = of(r); }
	}
	return b;
}

// o trăsătură pe care linia portativului o taie rămâne întreagă
static void bridge(const Page& P, Mask& m) {
	const int W = P.W, H = P.H;
	const Mask M = m;
	for (const Staff& st : P.staves) for (const StaffLine& L : st.L) for (size_t i = 0; i < L.y.size(); i++) {
		const int x = st.x0 + (int)i, a = L.r0[i] - 1, b = L.r1[i] + 1;
		if (x < 1 || x >= W - 1 || a < 0 || b >= H || b - a > 3 * P.cal.tl + 3) continue;
		bool up = false, dn = false;
		for (int d = -1; d <= 1; d++) { up = up || M[(size_t)a * W + x + d]; dn = dn || M[(size_t)b * W + x + d]; }
		if (up && dn) for (int y = a + 1; y < b; y++) m[(size_t)y * W + x] = 1;
	}
}
// bucățile de cerneală ale fiecărui portativ, de la stânga la dreapta
static std::vector<Reader> readers(const Page& P, const Mask& m) {
	const int W = P.W, H = P.H;
	std::vector<int> lab;
	const int nl = label(m, W, H, true, lab);
	std::vector<std::vector<int>> px((size_t)nl + 1);
	for (size_t i = 0; i < lab.size(); i++) if (lab[i]) px[(size_t)lab[i]].push_back((int)i);
	std::vector<Reader> out;
	for (size_t k = 0; k < P.staves.size(); k++) {
		Reader R{P, P.staves[k], {}};
		for (const auto& l : px) {
			if (l.empty()) continue;
			const int a = l[0], b = l[l.size() / 2];
			if (R.uAt(b % W) < -3 || R.pAt(b % W, b / W) < -8 || R.pAt(a % W, a / W) > 8) continue;
			Ink c = R.of(l);
			if (c.n < 0.02 || c.p1 < -1.2 || c.p0 > 5 || c.u1 < -0.3 || c.h() < 0.1) continue;
			R.ink.push_back(std::move(c));
		}
		std::sort(R.ink.begin(), R.ink.end(), [](const Ink& a, const Ink& b) { return a.u0 < b.u0; });
		out.push_back(std::move(R));
	}
	return out;
}

void readPreambles(Page& P) {
	const int W = P.W, H = P.H;
	Mask m = P.closed;
	bridge(P, m);
	// (barele și acoladele sistemului, mai înalte decât orice semn)
	for (const Seg& s : P.segs) if (s.len > 8 * P.cal.S) {
		const Pt u = (s.b - s.a) * (1 / s.len);
		for (double t = -0.3 * P.cal.S; t <= s.len + 0.3 * P.cal.S; t += 0.5) for (double q = -0.5 * s.w - 1; q <= 0.5 * s.w + 1; q += 0.5) { const Pt z = s.a + u * t + Pt{-u.y, u.x} * q; const int x = (int)std::lround(z.x), y = (int)std::lround(z.y); if (x >= 0 && y >= 0 && x < W && y < H) m[(size_t)y * W + x] = 0; }
	}
	for (const Staff& st : P.staves) for (int x = std::max(0, st.x0 - (int)(2 * st.S)); x <= std::min(W - 1, st.x0 + (int)(4 * st.S)); x++) {
		const double a = st.yAt(0, x), b = st.yAt(4, x), lo = a - 0.7 * (b - a), hi = b + 0.7 * (b - a);
		for (int y = std::max(0, (int)a); y <= std::min(H - 1, (int)b);) {
			if (!P.ink[(size_t)y * W + x] && !m[(size_t)y * W + x]) { y++; continue; }
			auto on = [&](int z) { return z >= 0 && z < H && (P.ink[(size_t)z * W + x] || m[(size_t)z * W + x]); };
			int u = y, v = y; while (on(u - 1)) u--; while (on(v + 1)) v++;
			if (v - u > b - a && (u < lo || v > hi)) for (int z = u; z <= v; z++) m[(size_t)z * W + x] = 0;
			y = v + 1;
		}
	}
	std::vector<Reader> readers = e2::readers(P, m);
	struct Turn { double u; char cls; double at, e; Ink ink; };
	struct Read { std::vector<int> signs; Glyph clef; int key = 99; double keyE = 0; Reader::Time time; double sure = 0; };
	P.pre.assign(P.staves.size(), {});
	std::vector<Read> read(P.staves.size());
	par((int)readers.size(), [&](int k) {
		Reader& R = readers[(size_t)k];
		// cheia și armura se citesc împreună: locul semnelor pe portativ spune și el în ce cheie sunt
		double best = 1e9, second = 1e9;
		for (const Glyph& g : R.clefs()) {
			if (g.e > 0.75) continue;
			const double shift = g.cls == 'F' ? 1 : g.cls == 'A' ? g.at - 1.5 : 0; // (do central: treapta 5 sub portativ în cheia sol, 5 − 3½ = 1½)
			for (char kind : {'#', 'b'}) {
				Reader Q = R;
				std::vector<char> used(Q.ink.size(), 0);
				for (int i : g.of) used[(size_t)i] = 1;
				Read z; z.clef = g; z.key = 0;
				double cost = g.e, end = g.ink.u1;
				bool bad = false;
				// (un cap imediat în dreapta, pe treapta semnului: semnul e alterația notei, nu al armurii)
				// (inelul din bucla unei cifre a metrului nu e un cap)
				std::map<const Head*, bool> figure;
				auto digit = [&](const Head& h) {
					if (h.stem >= 0 || !h.hollow) return false;
					auto it = figure.find(&h);
					if (it != figure.end()) return it->second;
					bool in = false; const double u = Q.uAt(h.c.x), p = Q.pAt(h.c.x, h.c.y);
					for (int j = 0; j < (int)Q.ink.size() && !in; j++) if (const Ink& c = Q.ink[(size_t)j]; !used[(size_t)j] && u > c.u0 - 0.5 && u < c.u1 + 0.5 && p > c.p0 - 0.5 && p < c.p1 + 0.5) in = Q.time(j, used).best <= 0.3;
					return figure[&h] = in;
				};
				auto noted = [&](const Ink& c, double at) { return std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { if (digit(h)) return false; const double u = Q.uAt(h.c.x) - (h.a + h.ring) / P.staves[(size_t)k].S; return u > c.u1 - 0.4 && u < c.u1 + 1.2 && std::fabs(Q.pAt(h.c.x, h.c.y) - at) <= 0.35; }); };
				for (int guard = 0; guard < 24; guard++) {
					int i = -1;
					for (int j = 0; j < (int)Q.ink.size(); j++) if (!used[(size_t)j] && Q.ink[(size_t)j].u1 > g.ink.u0 + 0.6 * g.ink.w() && Q.ink[(size_t)j].p0 < 4.6 && Q.ink[(size_t)j].p1 > -0.8 && (i < 0 || Q.ink[(size_t)j].u0 < Q.ink[(size_t)i].u0)) i = j;
					if (i < 0 || Q.ink[(size_t)i].u0 > end + 4.5) break;
					const Ink c = Q.ink[(size_t)i];
					if (g.cls == 'F' && c.n < 0.35 && c.h() < 0.9 && c.w() < 0.9 && c.p0 > -0.3 && c.p1 < 2.2 && c.u0 < g.ink.u1 + 1.6) { used[(size_t)i] = 1; continue; }
					if (c.p0 > 4.2 || c.p1 < -0.6 || (c.w() > 4 && (c.p0 > 3 || c.p1 < 1))) { used[(size_t)i] = 1; continue; } // (legato, text, linii suplimentare)
					const Reader::Time t = Q.time(i, used);
					Ink rest;
					const Glyph s = z.key < 7 ? Q.signAt(i, used, kind, z.key, shift, &rest) : Glyph{};
					if (s.e <= (z.key ? std::min(0.5, z.keyE / z.key + 0.16) : 0.5) && s.e < t.best + (z.key ? 0 : 0.1) && s.ink.u0 < end + (z.key ? 1.7 : 3.4)) {
						for (int j : s.of) used[(size_t)j] = 1;
						if (rest.px.size() > 0.35 * P.staves[(size_t)k].S * P.staves[(size_t)k].S) { Q.ink.push_back(rest); used.push_back(0); }
						// (pe locul lui din armură și, totodată, pe treapta primei note: poate fi al oricăreia. Rândul acesta nu știe câte
						// semne are armura; o spun celelalte rânduri)
						if (noted(s.ink, s.at)) { bad = true; break; }
						z.signs.insert(z.signs.end(), s.ink.px.begin(), s.ink.px.end());
						z.key++; z.keyE += s.e; end = s.ink.u1; cost -= 0.12 - 0.2 * s.e;
						continue;
					}
					if (t.best <= 0.34) { z.time = t; cost -= 0.05; break; }
					if (c.n < 0.12) { used[(size_t)i] = 1; continue; }
					// (încă o cerneală în locul armurii, care nu e a unei note și pe care nu o pot așeza în șir: armura rămâne necitită)
					const bool note = noted(c, c.mid()) || std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { const double u = Q.uAt(h.c.x), p = Q.pAt(h.c.x, h.c.y); return u > c.u0 - 0.2 && u < c.u1 + 0.2 && p > c.p0 - 0.2 && p < c.p1 + 0.2; });
					bad = c.h() >= 1.3 && c.u0 < end + (note ? 0.6 : 1.2) && c.p0 > -2 && c.p1 < 5;
					break;
				}
				if (kind == 'b') z.key = -z.key;
				if (bad) z.key = 99;
				if (cost < best) { if (read[(size_t)k].clef.cls && (read[(size_t)k].clef.cls != g.cls || read[(size_t)k].clef.at != g.at)) second = best; best = cost; read[(size_t)k] = z; }
				else if (g.cls != read[(size_t)k].clef.cls) second = std::min(second, cost);
			}
		}
		read[(size_t)k].sure = second - best;
	});
	// metrul e al sistemului întreg: portativele legate printr-o bară îl scriu toate, unul sub altul. Fiecare îl citește cu
	// costurile lui; scrierea cea mai ieftină pentru toate e metrul. Se caută la începutul rândului și după fiecare bară
	std::vector<int> sys(P.staves.size());
	for (size_t k = 0; k < sys.size(); k++) sys[k] = (int)k;
	auto on = [&](const Bar& b, size_t k, double& u) {
		const Reader& R = readers[k];
		const Pt a = b.s.a, z = b.s.b;
		const double pa = R.pAt(a.x, a.y), pz = R.pAt(z.x, z.y);
		if (pa > 1 || pz < 3) return false;
		const double t = (2 - pa) / (pz - pa);
		u = R.uAt(a.x + (z.x - a.x) * t);
		return u > -1.5 && u < R.uAt(P.staves[k].x1) + 1.5;
	};
	for (const Bar& b : P.bars) { int f = -1; double u; for (size_t k = 0; k < sys.size(); k++) if (on(b, k, u)) { if (f < 0) f = sys[k]; else { const int o = sys[k]; for (int& g : sys) if (g == o) g = f; } } }
	struct Seen { size_t k; double x; Reader::Time t; bool start; double bar = 1e9; };
	std::vector<std::vector<Seen>> seen(P.staves.size());
	par((int)readers.size(), [&](int ki) {
		const size_t k = (size_t)ki;
		const Reader& R = readers[k];
		if (read[k].time.best < 1) seen[k].push_back({k, P.staves[k].x0 + (read[k].time.ink.u0 + read[k].time.ink.u1) / 2 * P.staves[k].S, read[k].time, true});
		for (const Bar& b : P.bars) {
			double u;
			if (!on(b, k, u) || u < 3) continue;
			std::vector<char> used(R.ink.size(), 0);
			// (metrul scris chiar înaintea barei de repetiție: e al măsurii de după ea)
			bool early = false;
			if (b.thick) for (int i = 0; i < (int)R.ink.size() && !early; i++) if (const Ink& c = R.ink[(size_t)i]; c.u1 < u + 0.1 && c.u0 > u - 4 && c.n > 0.15 && c.n < 4) {
				Reader::Time t = R.time(i, used);
				if (t.best > 0.3 || t.ink.u1 > u + 0.1) continue;
				early = std::none_of(R.ink.begin(), R.ink.end(), [&](const Ink& z) { return z.n > 0.12 && z.u0 > t.ink.u1 && z.u1 < u && z.p1 > -0.3 && z.p0 < 4.3; });
				if (early) seen[k].push_back({k, P.staves[k].x0 + (u + 1.3) * P.staves[k].S, t, false}); // (după amândouă trăsăturile barei)
			}
			if (early) continue;
			for (int i = 0; i < (int)R.ink.size(); i++) if (R.ink[(size_t)i].u0 > u + 0.1 && R.ink[(size_t)i].u0 < u + 14 && R.ink[(size_t)i].n > 0.15 && R.ink[(size_t)i].n < 4) {
				Reader::Time t = R.time(i, used);
				if (t.best > 0.3) continue;
				// (notele întregi stivuite, recunoscute după forma lor de pe pagină, seamănă cu un 8 peste 8)
				if (std::count_if(P.heads.begin(), P.heads.end(), [&](const Head& h) { const double hu = R.uAt(h.c.x), hp = R.pAt(h.c.x, h.c.y); return h.face == 3 && hu > t.ink.u0 && hu < t.ink.u1 && hp > t.ink.p0 && hp < t.ink.p1; }) >= 2) continue;
				// (cifrele stau imediat după bară: între ele doar semnele unei armuri noi)
				std::vector<char> mid(R.ink.size(), 1);
				double end = u;
				for (int j = 0; j < (int)R.ink.size(); j++) if (std::find(t.of.begin(), t.of.end(), j) == t.of.end() && R.ink[(size_t)j].n > 0.12 && R.ink[(size_t)j].u0 > u + 0.1 && R.ink[(size_t)j].u1 < t.ink.u0 + 0.3 && R.ink[(size_t)j].p1 > -0.3 && R.ink[(size_t)j].p0 < 4.3) mid[(size_t)j] = 0;
				bool first = true;
				for (int j = 0; j < (int)R.ink.size() && first; j++) if (!mid[(size_t)j]) {
					Glyph g;
					for (const auto& l : R.groups(j, mid, 2.6, 4.2)) for (char q : {'#', 'b', 'n'}) { Glyph o = R.sign(R.merge(l), q); if (o.e < g.e) { g = o; g.of = l; } }
					first = g.e <= 0.42 && g.ink.u0 < end + 2.5;
					end = g.ink.u1;
					for (int q : g.of) mid[(size_t)q] = 1;
				}
				first = first && t.ink.u0 < end + 3;
				if (first) { seen[k].push_back({k, P.staves[k].x0 + (t.ink.u0 + t.ink.u1) / 2 * P.staves[k].S, t, false, u}); break; }
			}
		}
	});
	std::vector<Seen> all;
	for (auto& l : seen) for (auto& t : l) all.push_back(std::move(t));
	std::vector<char> done(all.size(), 0);
	for (size_t a = 0; a < all.size(); a++) if (!done[a]) {
		std::vector<size_t> same;
		for (size_t b = a; b < all.size(); b++) if (!done[b] && sys[all[b].k] == sys[all[a].k] && std::fabs(all[a].x - all[b].x) <= 2 * P.cal.S && std::none_of(same.begin(), same.end(), [&](size_t c) { return all[c].k == all[b].k; })) { same.push_back(b); done[b] = 1; }
		const size_t n = (size_t)std::count(sys.begin(), sys.end(), sys[all[a].k]);
		std::map<std::string, double> sum;
		for (size_t b : same) for (const auto& z : all[b].t.e) sum[z.first] += 0;
		for (auto& z : sum) for (size_t b : same) { auto it = all[b].t.e.find(z.first); z.second += (it == all[b].t.e.end() ? all[b].t.best + 0.2 : it->second) / (double)same.size(); }
		std::string first; double e1 = 1e9, e2 = 1e9;
		for (const auto& z : sum) if (z.second < e1) { e2 = e1; e1 = z.second; first = z.first; } else e2 = std::min(e2, z.second);
		const bool ok = (2 * same.size() > n && e1 <= (n > 1 ? 0.34 : 0.28)) || (2 * same.size() == n && e1 <= 0.25);
		if ((e2 - e1) * (double)same.size() < 0.02) { std::string second; for (const auto& z : sum) if (z.first != first && z.second == e2) second = z.first; first += " " + second; } // (două scrieri la fel de apropiate: măsurile aleg)
		if (ok) for (size_t b : same) {
			Preamble& R = P.pre[all[b].k];
			done[b] = 2;
			R.times.push_back({readers[all[b].k].uAt(all[b].x), first});
			R.ink.push_back(all[b].t.ink.px);
			// (capul „citit” în cifra metrului iese din pagină)
			const Reader& Q = readers[all[b].k]; const Ink& c = all[b].t.ink;
			// (la fel bara „citită” în piciorul cifrelor lui: doar pe portativul acesta, între marginile lor)
			P.bars.erase(std::remove_if(P.bars.begin(), P.bars.end(), [&](const Bar& z) { double u; return z.s.len < 6 * P.cal.S && on(z, all[b].k, u) && u > c.u0 && u < c.u1; }), P.bars.end());
			for (size_t h = P.heads.size(); h-- > 0;) {
				const double u = Q.uAt(P.heads[h].c.x), p = Q.pAt(P.heads[h].c.x, P.heads[h].c.y);
				if (P.heads[h].stem >= 0 || u < c.u0 || u > c.u1 || p < c.p0 || p > c.p1) continue;
				P.heads.erase(P.heads.begin() + (long)h);
				for (Stem& t : P.stems) for (int& q : t.heads) if (q > (int)h) q--;
				for (size_t z = P.signs.size(); z-- > 0;) { if (P.signs[z].head == (int)h) P.signs.erase(P.signs.begin() + (long)z); else if (P.signs[z].head > (int)h) P.signs[z].head--; }
			}
		}
	}
	// (cerneala luată drept metru, pe care sistemul nu l-a recunoscut: ce scrie în locul armurii rămâne necitit)
	for (size_t a = 0; a < all.size(); a++) if (all[a].start && done[a] != 2 && read[all[a].k].clef.cls && all[a].t.ink.p0 < 4 && all[a].t.ink.p1 > 0) read[all[a].k].key = 99;
	// (între bară și metrul nou de după ea stau doar semnele armurii: nota „citită” acolo e făcută din ele)
	{
		Mask out(P.stems.size(), 0), drop(P.heads.size(), 0);
		for (const Seen& s : all) if (s.bar < 1e9 && done[(size_t)(&s - &all[0])] == 2) {
			const Reader& Q = readers[s.k];
			auto in = [&](Pt c) { const double u = Q.uAt(c.x), p = Q.pAt(c.x, c.y); return u > s.bar + 0.3 && u < s.t.ink.u0 && p > -2.5 && p < 6.5; };
			for (size_t t = 0; t < P.stems.size(); t++) out[t] |= in((P.stems[t].s.a + P.stems[t].s.b) * 0.5);
			for (size_t h = 0; h < P.heads.size(); h++) drop[h] |= P.heads[h].stem < 0 && in(P.heads[h].c);
		}
		discard(P, out, drop);
	}
	// cerneala notelor citite (tija cu capetele ei și grinda)
	Mask notes(P.closed.size(), 0);
	auto paint = [&](Pt a, Pt b, double r) { const Pt d = b - a; const double L = std::max(1.0, norm(d)); for (double t = 0; t <= L; t += 1) { const Pt c = a + d * (t / L); for (int y = (int)(c.y - r); y <= c.y + r; y++) for (int x = (int)(c.x - r); x <= c.x + r; x++) if (x >= 0 && y >= 0 && x < W && y < H && std::hypot(x - c.x, y - c.y) <= r) notes[(size_t)y * W + x] = 1; } };
	for (const Stem& t : P.stems) if (!t.heads.empty()) paint(t.s.a, t.s.b, 0.5 * t.s.w + 0.5 * P.cal.w);
	for (const Head& h : P.heads) paint(h.c, h.c, h.a + h.ring + 0.5 * P.cal.w);
	for (const Beam& b : P.beams) paint(b.a, b.b, 0.5 * b.t + 0.5 * P.cal.w);
	// o cheie nouă în mijlocul rândului: aceleași desene, scrise de obicei mai mic
	par((int)readers.size(), [&](int k) {
		const Reader& R = readers[(size_t)k];
		const double from = read[(size_t)k].clef.cls ? read[(size_t)k].clef.ink.u1 + 2 : 3;
		std::vector<Turn> all;
		std::vector<char> no(R.ink.size(), 0);
		for (int i = 0; i < (int)R.ink.size(); i++) if (R.ink[(size_t)i].u0 > from && R.ink[(size_t)i].n > 0.3 && R.ink[(size_t)i].w() < 3.5) for (const auto& g : R.groups(i, no, 3.2, 8)) {
			if (g[0] != i) continue;
			const Ink c = R.merge(g);
			if (c.h() < 1.8 || c.w() < 0.8 || c.n < 0.6) continue;
			auto l = R.look(c, "FAG");
			int dots = 0;
			for (const Ink& d : R.ink) if (d.n < 0.3 && d.w() < 0.7 && d.h() < 0.7 && d.u0 > c.u1 - 0.3 && d.u0 < c.u1 + 1.3 && d.p1 > 0 && d.p0 < 2) dots |= d.mid() < 1 ? 1 : 2;
			l['F'] += 0.3 * (Reader::off(c.h(), 2, 4) + Reader::off(c.p0, -0.5, 0.8) + Reader::off(c.w(), 1, 2.6)) + (dots == 3 ? 0 : 0.2);
			l['A'] += 0.3 * (Reader::off(c.h(), 2.6, 4.6) + Reader::off(c.w(), 1, 2.4) + 2 * Reader::off(std::fabs(c.mid() - std::round(c.mid())), 0, 0.25));
			l['G'] += 0.3 * (Reader::off(c.h(), 4, 8.5) + Reader::off(c.w(), 1.2, 3) + Reader::off(c.p0, -3, 1) + Reader::off(c.p1, 4, 7));
			for (const auto& z : l) if (z.second < 0.42) all.push_back({(c.u0 + c.u1) / 2, z.first, z.first == 'A' ? std::round(c.mid()) : 0, z.second, c});
		}
		// (cerneala unor note poate semăna de departe cu o cheie; o cheie adevărată seamănă mult. Una ștearsă, a nimănui, lasă
		// cheia nesigură de acolo încolo)
		std::sort(all.begin(), all.end(), [](const Turn& a, const Turn& b) { return a.e < b.e; });
		std::vector<Turn> keep;
		// (o bară a sistemului trece prin desen: bara și armura nouă de lângă ea, nu o cheie)
		auto barred = [&](const Ink& c) { return std::any_of(P.bars.begin(), P.bars.end(), [&](const Bar& b) { double u, v; return on(b, (size_t)k, u) && u > c.u0 - 0.1 && u < c.u1 + 0.1 && std::any_of(P.bars.begin(), P.bars.end(), [&](const Bar& o) { return !on(o, (size_t)k, v) && std::fabs((o.s.a.x + o.s.b.x - b.s.a.x - b.s.b.x) / 2) < 0.5 * P.cal.S; }); }); };
		// (un acord de note întregi: ovale goale la terță, strânse între ele pe amândouă laturile; cheia do are o latură dreaptă)
		auto column = [&](const Ink& c) {
			const int K = (int)std::lround(c.h() + 0.05);
			const double gap = K > 1 ? (c.h() - 0.95) / (K - 1) : 0, u = (c.u0 + c.u1) / 2;
			if (K < 2 || std::fabs(gap - 1) > 0.12) return false;
			std::vector<double> lo((size_t)(2 * K), 1e9), hi((size_t)(2 * K), -1e9);
			std::vector<char> full((size_t)(2 * K), 0);
			for (int q : c.px) if (P.hr[(size_t)q] < 1.5 * P.cal.S) {
				const double a = R.uAt(q % W), z = 2 * (R.pAt(q % W, q / W) - c.p0 - 0.475) / gap;
				const int r = (int)std::lround(z);
				if (r < 0 || r > 2 * K - 2 || std::fabs(z - r) > 0.3) continue;
				lo[(size_t)r] = std::min(lo[(size_t)r], a); hi[(size_t)r] = std::max(hi[(size_t)r], a);
				if (std::fabs(a - u) < 0.08 && std::fabs(z - r) < 0.15) full[(size_t)r] = 1;
			}
			for (int r = 0; r < 2 * K - 1; r++) if (r % 2 ? !full[(size_t)r] || std::max(lo[(size_t)r - 1], lo[(size_t)r + 1]) > lo[(size_t)r] - 0.08 || std::min(hi[(size_t)r - 1], hi[(size_t)r + 1]) < hi[(size_t)r] + 0.08 : full[(size_t)r]) return false;
			return true;
		};
		for (const Turn& t : all) {
			if (t.cls == 'A' && (t.at < 1 || t.at > 4)) continue;
			if (barred(t.ink) || column(t.ink)) continue;
			// (două cifre una peste alta: un metru seamănă de departe cu cheia do)
			{
				const std::vector<char> none(R.ink.size(), 0);
				bool digits = false;
				for (int j = 0; j < (int)R.ink.size() && !digits; j++) if (const Ink& c = R.ink[(size_t)j]; c.n > 0.15 && c.u0 > t.ink.u0 - 0.1 && c.u1 < t.ink.u1 + 0.1 && c.p0 > t.ink.p0 - 0.1 && c.p1 < t.ink.p1 + 0.1) digits = R.time(j, none).best < t.e;
				if (digits) continue;
			}
			const Preamble& p = P.pre[(size_t)k];
			if (std::any_of(p.times.begin(), p.times.end(), [&](const std::pair<double, std::string>& q) { return std::fabs(q.first - t.u) < 1.5; }) || std::any_of(p.ink.begin(), p.ink.end(), [&](const std::vector<int>& l) { std::vector<int> c; std::set_intersection(l.begin(), l.end(), t.ink.px.begin(), t.ink.px.end(), std::back_inserter(c)); return 2 * c.size() > l.size(); }) || std::any_of(keep.begin(), keep.end(), [&](const Turn& q) { return std::fabs(q.u - t.u) < 2.5; })) continue;
			// (cheia do are la stânga o bară plină, cât toată înălțimea ei)
			const double busy = (double)std::count_if(t.ink.px.begin(), t.ink.px.end(), [&](int i) { return notes[(size_t)i]; }) / (double)t.ink.px.size();
			if (t.cls == 'A' && R.wall(t.ink) < 0.95) { if (t.e <= 0.34 && busy < 0.2) { keep.push_back(t); keep.back().cls = 0; } continue; }
			if (t.e <= 0.3 || (t.e <= 0.34 && busy < 0.2 && t.cls != 'G')) keep.push_back(t);
			else if (busy < 0.2 && t.ink.h() >= 3.5 && t.ink.w() >= 1.2) { keep.push_back(t); keep.back().cls = 0; }
		}
		std::sort(keep.begin(), keep.end(), [](const Turn& a, const Turn& b) { return a.u < b.u; });
		for (const Turn& t : keep) P.pre[(size_t)k].turns.push_back({t.u, t.cls ? clefName(t.cls, t.at) : ""});
	});
	for (size_t k = 0; k < read.size(); k++) {
		const Read& z = read[k];
		P.pre[k].doubt = z.clef.ink.px;
		if (!z.clef.cls || z.sure < 0.1 || z.clef.e > 0.68) continue;
		P.pre[k].doubt.clear();
		Preamble& R = P.pre[k];
		if (z.clef.cls == 'A' && (z.clef.at < 1 || z.clef.at > 4)) continue;
		R.clef = clefName(z.clef.cls, z.clef.at);
		R.key = z.key;
		R.ink.push_back(z.clef.ink.px);
		R.mark = z.clef.ink.px;
		R.signs = z.signs;
		// (linia groasă a cheii do, după linia de la începutul rândului, nu e o bară)
		if (z.clef.cls == 'A') {
			double u, head = 1e9;
			for (const Bar& b : P.bars) if (on(b, k, u)) head = std::min(head, u);
			P.bars.erase(std::remove_if(P.bars.begin(), P.bars.end(), [&](const Bar& b) { return b.s.len < 6 * P.cal.S && on(b, k, u) && u > head + 0.3 && u < z.clef.ink.u1 + 0.1; }), P.bars.end());
		}
	}
	// (la fel nota „citită” din cerneala unei armuri: capul ei e cu totul burta unui semn citit)
	{
		Mask sign(P.ink.size(), 0), out(P.stems.size(), 0), drop(P.heads.size(), 0);
		for (const Preamble& p : P.pre) if (p.key != 99) for (int i : p.signs) sign[(size_t)i] = 1;
		for (size_t h = 0; h < P.heads.size(); h++) {
			const Head& c = P.heads[h]; const double r = std::max(c.a, c.b); int of = 0, in = 0;
			for (int y = std::max(0, (int)(c.c.y - r)); y <= std::min(P.H - 1, (int)(c.c.y + r)); y++) for (int x = std::max(0, (int)(c.c.x - r)); x <= std::min(P.W - 1, (int)(c.c.x + r)); x++) if (const size_t i = (size_t)y * P.W + x; P.ink[i] && !P.pure[i] && std::hypot(x - c.c.x, y - c.c.y) <= r) { of++; in += sign[i]; }
			if (2 * in > of) { if (c.stem < 0) drop[h] = 1; else if (P.stems[(size_t)c.stem].heads.size() == 1) out[(size_t)c.stem] = 1; }
		}
		discard(P, out, drop);
	}
}

// Treapta și alterația fiecărui cap. Pata capului e cerneala mai groasă decât pixul din jurul centrului lui; un cap are o
// singură pată: două capete ale aceleiași tije pe aceeași pată sunt unul singur, iar pe aceeași treaptă a aceleiași tije nu
// stau două capete — cel din stânga e semnul din fața celuilalt. Semnul se citește din cerneala liberă din stânga acordului,
// cu aceleași desene ca armura, pe treapta capului lui; cerneala cât un semn care nu se poate citi lasă înălțimea nesigură
// `bow`: cerneala arcelor citite (arcul lipit de cap nu e din pata lui)
void readTones(Page& P, const Mask& busy, const Mask& bow, const std::vector<int>& headSt) {
	const int W = P.W, H = P.H;
	const double S = P.cal.S, w = P.cal.w;
	const size_t n = P.heads.size();
	P.tone.assign(n, {});
	for (Preamble& p : P.pre) { p.trios.clear(); p.keys.clear(); }
	// pata: pixelii cu miez mai gros decât pixul (raza > 0.7 w), umflați înapoi
	std::vector<Mom> blob(n);
	std::vector<std::vector<int>> px(n), tall(n); // (tall: pata întreagă a acordului, când iese din fereastra capului)
	Mask fat(P.closed.size(), 0);
	for (size_t i = 0; i < fat.size(); i++) fat[i] = P.closed[i] && !bow[i] && P.dc[i] > 0.75 * w;
	std::vector<uint8_t> flat(n, 0);
	std::vector<double> whole(n, 0); // aria petei întregi, cu linia suplimentară cu tot
	auto pos = [&](size_t h, Pt c) { const Staff& st = P.staves[(size_t)headSt[h]]; const double a = st.yAt(0, c.x), b = st.yAt(4, c.x); return 4 * (c.y - a) / (b - a); };
	par((int)n, [&](int h) {
		const Head& hd = P.heads[(size_t)h];
		P.tone[(size_t)h].c = hd.c;
		if (hd.hollow) return;
		const double p = pos((size_t)h, hd.c);
		const bool out = p < -0.4 || p > 4.4;
		// (o trăsătură culcată, pe treapta unei linii suplimentare)
		auto lying = [&](double r2, Pt u) { return out && r2 > 5 && std::fabs(dot(u, P.d0)) > 0.94 && std::fabs(p - std::round(p)) < 0.25; };
		flat[(size_t)h] = lying(hd.a * hd.a / std::max(1e-9, hd.b * hd.b), {std::cos(hd.ang), std::sin(hd.ang)});
		const double R = 1.1 * S, r = 0.75 * w;
		// bucata miezului cea mai apropiată de centrul capului, într-o fereastră cât un cap; `far`: oricât de-a lungul tijei
		// (capetele stivuite ale unui acord sunt o singură pată)
		auto grow = [&](double V) {
			std::vector<int> core, q;
			for (int y = std::max(0, (int)(hd.c.y - V)); y <= std::min(H - 1, (int)(hd.c.y + V)); y++) for (int x = std::max(0, (int)(hd.c.x - V)); x <= std::min(W - 1, (int)(hd.c.x + V)); x++) {
				const size_t i = (size_t)y * W + x; const Pt d{x - hd.c.x, y - hd.c.y};
				if (fat[i] && P.rendered[i] != R_BEAM && (V > R ? std::fabs(dot(d, P.d0)) <= R && std::fabs(dot(d, P.n0)) <= V : norm(d) <= R)) core.push_back((int)i);
			}
			std::map<int, int> at; for (int i : core) at[i] = 0;
			int seed = -1; double bd = 0.6 * S;
			for (int i : core) { const double d = std::hypot(i % W - hd.c.x, i / W - hd.c.y); if (d <= bd) { bd = d; seed = i; } }
			if (seed < 0) return q;
			q.push_back(seed); at[seed] = 1;
			for (size_t k = 0; k < q.size(); k++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { auto it = at.find(q[k] + dy * W + dx); if (it != at.end() && !it->second) { it->second = 1; q.push_back(it->first); } }
			return q;
		};
		const int k = (int)std::ceil(r);
		auto swell = [&](const std::vector<int>& q) {
			std::map<int, char> on;
			for (int i : q) for (int dy = -k; dy <= k; dy++) for (int dx = -k; dx <= k; dx++) if (dx * dx + dy * dy <= r * r) { const int x = i % W + dx, y = i / W + dy; if (x >= 0 && y >= 0 && x < W && y < H && P.closed[(size_t)y * W + x] && !bow[(size_t)y * W + x]) on[y * W + x] = 1; }
			return on;
		};
		const std::vector<int> q = grow(R);
		if (q.empty()) return;
		if (const std::vector<int> z = grow(6 * S); z.size() > 1.2 * q.size()) for (const auto& o : swell(z)) tall[(size_t)h].push_back(o.first);
		const std::map<int, char> on = swell(q);
		// (în afara portativului, linia suplimentară care trece prin cap nu e a lui: trăsătură orizontală mai lungă decât un cap)
		Mom all;
		for (const auto& o : on) { px[(size_t)h].push_back(o.first); all.add(o.first % W, o.first / W); if (!out || P.hr[(size_t)o.first] < 1.5 * S) blob[(size_t)h].add(o.first % W, o.first / W); }
		whole[(size_t)h] = all.n;
		if (blob[(size_t)h].n < 0.3 * all.n) { blob[(size_t)h] = all; flat[(size_t)h] = out; }
		double l1, l2; Pt u;
		blob[(size_t)h].pca(l1, l2, u);
		if (lying(l1 / std::max(1e-9, l2), u)) flat[(size_t)h] = 1;
	});
	std::vector<double> area;
	// (aria unui cap: a capetelor singure pe tija lor; petele acordurilor cuprind mai multe)
	for (int one = 1; one >= 0 && area.size() < 5; one--) { area.clear(); for (size_t h = 0; h < n; h++) if (blob[h].n > 0 && (!one || (P.heads[h].stem >= 0 && P.stems[(size_t)P.heads[h].stem].heads.size() == 1))) area.push_back(blob[h].n); }
	const double A = area.empty() ? 0.5 * S * S : median(area);
	for (size_t h = 0; h < n; h++) if (blob[h].n >= 0.4 * A && blob[h].n <= 1.5 * A) P.tone[h].c = blob[h].mean();
	// (capul paginii: elipsa cu aria petelor singure, cu proporția și înclinarea lor)
	std::vector<double> ra, an;
	for (size_t h = 0; h < n; h++) if (blob[h].n >= 0.8 * A && blob[h].n <= 1.2 * A) { double l1, l2; Pt u; blob[h].pca(l1, l2, u); ra.push_back(std::sqrt(l1 / std::max(1e-9, l2))); an.push_back(std::remainder(std::atan2(u.y, u.x), PI)); }
	const double ratio = ra.empty() ? 1.3 : median(ra), tilt = an.empty() ? 0 : median(an), oneB = std::sqrt(A / (PI * ratio)), oneA = ratio * oneB, oneC = std::cos(tilt), oneS = std::sin(tilt);
	auto lat = [&](Pt a) { return dot(a, P.d0); };
	auto ver = [&](Pt a) { return dot(a, P.n0); };
	// o pată cu aria a K capete sunt K capete: centrele lor sunt centrele celor K jumătăți ale petei, oricâte s-au găsit înainte
	std::vector<uint8_t> split(n, 0), lone(n, 0); // (lone: din toată pata a ieșit un singur cap)
	for (const Stem& t : P.stems) for (int a0 : t.heads) {
		const size_t a = (size_t)a0;
		if (split[a] || P.heads[a].hollow || (whole[a] <= 1.5 * A && tall[a].empty())) continue;
		for (const bool high : {true, false}) {
		if (split[a] || (high ? tall[a].empty() : whole[a] <= 1.5 * A)) continue;
		std::vector<int> all = high ? tall[a] : px[a], in{a0};
		for (int b : t.heads) if (b != a0 && !split[(size_t)b] && !P.tone[(size_t)b].skip && !px[(size_t)b].empty()) {
			const std::vector<int>& pb = px[(size_t)b];
			size_t same = 0; for (int i : pb) same += std::binary_search(all.begin(), all.end(), i);
			if (5 * same > std::min(all.size(), pb.size())) { in.push_back(b); std::vector<int> u; std::set_union(all.begin(), all.end(), pb.begin(), pb.end(), std::back_inserter(u)); all.swap(u); }
		}
		const double p = pos(a, P.heads[a].c);
		if (p < -0.4 || p > 4.4) { std::vector<int> f; for (int i : all) if (P.hr[(size_t)i] < 1.5 * S) f.push_back(i); if (f.size() >= 0.5 * all.size()) all.swap(f); }
		const double q = (double)all.size() / A;
		Mom mo; for (int i : all) mo.add(i % W, i / W);
		double l1, l2; Pt u; mo.pca(l1, l2, u);
		// (două capete ale unei tije stau la o terță sau mai mult unul de altul ori, la secundă, de o parte și de alta a tijei;
		// altfel pata e un singur cap, scris mare)
		const Pt axis = (t.root - t.tip) * (1 / std::max(1.0, norm(t.root - t.tip)));
		auto side = [&](Pt z) { const Pt d = z - t.tip; return d.x * axis.y - d.y * axis.x; };
		// analiza prin sinteză: K capete ale paginii, desenate în centrele lor, trebuie să redea pata; câte sunt spune numărul
		// care o redă cel mai bine, iar el e sigur doar dacă o redă aproape întreagă și niciun alt număr nu o face la fel
		auto draw = [&](const std::vector<Pt>& c) {
			std::set<int> on;
			for (Pt z : c) for (int y = (int)(z.y - oneA); y <= z.y + oneA; y++) for (int x = (int)(z.x - oneA); x <= z.x + oneA; x++) { const double dx = x - z.x, dy = y - z.y; if (x >= 0 && y >= 0 && x < W && y < H && std::hypot((dx * oneC + dy * oneS) / oneA, (dy * oneC - dx * oneS) / oneB) <= 1) on.insert(y * W + x); }
			size_t both = 0; for (int i : all) both += on.count(i);
			return (double)both / (double)(all.size() + on.size() - both);
		};
		std::vector<Pt> c;
		double fit = -1, next = -1;
		for (int K = 1; K <= 6; K++) {
			if (std::fabs(q - K) > 1.3) continue;
			std::vector<Pt> z;
			for (int i = 0; i < K; i++) z.push_back(mo.mean() + u * ((2.0 * (i + 0.5) / K - 1) * std::sqrt(3 * l1)));
			for (int it = 0; it < 12; it++) { std::vector<Mom> g((size_t)K); for (int i : all) { size_t bj = 0; double bd = 1e18; for (size_t j = 0; j < z.size(); j++) { const double d = std::hypot(i % W - z[j].x, i / W - z[j].y); if (d < bd) { bd = d; bj = j; } } g[bj].add(i % W, i / W); } for (size_t j = 0; j < z.size(); j++) if (g[j].n > 0) z[j] = g[j].mean(); }
			bool ok = true;
			for (size_t i = 0; i < z.size(); i++) for (size_t j = 0; j < i; j++) { const double v = std::fabs(ver(z[i] - z[j])), x = side(z[i]), y = side(z[j]); ok = ok && (v >= 0.75 * S || (v >= 0.3 * S && x * y < 0 && std::min(std::fabs(x), std::fabs(y)) >= 0.3 * S)); }
			if (!ok) continue;
			const double f = draw(z);
			if (f > fit) { next = fit; fit = f; c = z; } else next = std::max(next, f);
		}
		if (high && (c.size() < 2 || fit < 0.8 || fit < next + 0.08)) continue; // (pata lungă nu e un acord: rămâne cea din fereastră)
		if (c.empty()) c.push_back(mo.mean());
		const int K = (int)c.size();
		std::vector<char> took((size_t)K, 0);
		if (K == 1) lone[a] = 1;
		for (int b : in) { split[(size_t)b] = 1; int bj = -1; double bd = 1e18; for (int j = 0; j < K; j++) if (!took[(size_t)j]) { const double d = norm(c[(size_t)j] - P.heads[(size_t)b].c); if (d < bd) { bd = d; bj = j; } } if (bj < 0) P.tone[(size_t)b].skip = 1; else { took[(size_t)bj] = 1; P.tone[(size_t)b].c = c[(size_t)bj]; } }
		for (int j = 0; j < K; j++) if (!took[(size_t)j]) P.tone[a].also.push_back(c[(size_t)j]);
		// (ori: capetele găsite sunt chiar atâtea câte are pata, iar aria ei e a lor)
		if ((fit < 0.8 || fit < next + 0.08) && ((int)in.size() != K || (K == 1 ? q > 2.5 : std::fabs(q - K) > 0.35))) P.tone[a].odd = true;
		if (high) px[a] = all;
		}
	}
	for (const Stem& t : P.stems) for (int a : t.heads) for (int b : t.heads) if (a != b && !P.tone[(size_t)a].skip && !P.tone[(size_t)b].skip && !(split[(size_t)a] && split[(size_t)b])) {
		const Pt d = P.heads[(size_t)b].c - P.heads[(size_t)a].c;
		if (flat[(size_t)b] && !flat[(size_t)a]) { P.tone[(size_t)b].skip = 1; continue; } // (linia suplimentară a capului de lângă ea)
		if (std::fabs(ver(d)) < 0.8 * S && std::fabs(lat(d)) < S && whole[(size_t)a] > 0 && whole[(size_t)a] <= 1.5 * A) { // (aceeași pată)
			const std::vector<int>& pa = px[(size_t)a]; const std::vector<int>& pb = px[(size_t)b];
			size_t same = 0; for (int i : pb) same += std::binary_search(pa.begin(), pa.end(), i);
			if (2 * same > std::min(pa.size(), pb.size())) { P.tone[(size_t)b].skip = 1; continue; }
		}
		if (std::fabs(ver(d)) < 0.35 * S && lat(d) > 0.5 * S && lat(d) < 2.4 * S) P.tone[(size_t)a].skip = 2;
	}
	// aceeași cerneală numărată cap la două tije din aceeași parte: e a tijei de care e lipită (două voci la unison au tijele opuse)
	const auto offStem = [&](size_t h) { const Stem& t = P.stems[(size_t)P.heads[h].stem]; return toSeg(P.heads[h].c, t.tip, t.root); };
	for (size_t a = 0; a < n; a++) for (size_t b = 0; b < n; b++) if (a != b && P.heads[a].stem >= 0 && P.heads[b].stem >= 0 && P.heads[a].stem != P.heads[b].stem && !P.tone[a].skip && !P.tone[b].skip && norm(P.heads[a].c - P.heads[b].c) < 0.35 * S
		&& P.stems[(size_t)P.heads[a].stem].dir == P.stems[(size_t)P.heads[b].stem].dir && P.stems[(size_t)P.heads[b].stem].heads.size() > 1 && offStem(b) > offStem(a)) P.tone[b].skip = 1;
	// un cap singur pe tija lui, din a cărui cerneală iese de fapt diezul notei din dreapta
	std::vector<char> given(n, 0); // 1: a primit așa un diez, 2: e chiar diezul
	for (size_t p = 0; p < n; p++) if (!P.tone[p].skip && !split[p] && !px[p].empty() && (P.heads[p].stem < 0 || P.stems[(size_t)P.heads[p].stem].heads.size() == 1)) {
		const Head& hd = P.heads[p];
		const int k = headSt[p], x0 = std::max(0, (int)(hd.c.x - 1.6 * S)), x1 = std::min(W - 1, (int)(hd.c.x + 1.6 * S)), y0 = std::max(0, (int)(hd.c.y - 2.6 * S)), y1 = std::min(H - 1, (int)(hd.c.y + 2.6 * S));
		const auto free = [&](int i) {
			if (P.rendered[(size_t)i] == R_BAR || P.rendered[(size_t)i] == R_BEAM) return false;
			const Pt z{(double)(i % W), (double)(i / W)};
			for (const Stem& t : P.stems) if (&t - &P.stems[0] != hd.stem && z.x > std::min(t.tip.x, t.root.x) - S && z.x < std::max(t.tip.x, t.root.x) + S && !t.heads.empty() && toSeg(z, t.tip, t.root) <= 0.8 * w) return false;
			for (size_t o = 0; o < n; o++) if (o != p && !P.tone[o].skip && norm(P.heads[o].c - z) < 1.2 * S && !std::binary_search(px[p].begin(), px[p].end(), i) && std::binary_search(px[o].begin(), px[o].end(), i)) return false;
			return true;
		};
		std::vector<int> l; std::set<int> seen;
		for (int i : px[p]) if (P.closed[(size_t)i] && i % W >= x0 && i % W <= x1 && i / W >= y0 && i / W <= y1 && free(i) && seen.insert(i).second) l.push_back(i);
		for (size_t q = 0; q < l.size(); q++) for (int d : {-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1}) { const int j = l[q] + d; if (j < 0 || j >= W * H || std::abs(j % W - l[q] % W) > 1 || j % W < x0 || j % W > x1 || j / W < y0 || j / W > y1 || !P.closed[(size_t)j] || seen.count(j) || !free(j)) continue; seen.insert(j); l.push_back(j); }
		if (l.empty()) continue;
		std::sort(l.begin(), l.end());
		Reader Q{P, P.staves[(size_t)k], {}};
		const Glyph z = Q.sign(Q.of(l), '#');
		if (z.e > 0.24) continue; // (o notă adevărată nu seamănă atât cu un diez)
		int to = -1; double bd = 2.6;
		for (size_t o = 0; o < n; o++) if (o != p && headSt[o] == k && !P.tone[o].skip && !given[o]) { const double d = Q.uAt(P.heads[o].c.x) - z.ink.u1; if (d > -0.2 && d < bd && std::fabs(z.at - Q.pAt(P.tone[o].c.x, P.tone[o].c.y)) <= 0.5) { bd = d; to = (int)o; } }
		if (to < 0) continue;
		P.tone[p].skip = 2; given[(size_t)to] = 1; given[p] = 2; px[p] = l;
	}
	// cerneala liberă: fără tije, grinzi, bare, petele capetelor adevărate, semnele preambulului și cele citite ca ritm
	Mask m = P.closed;
	for (size_t i = 0; i < m.size(); i++) if (P.rendered[i] == R_STEM || P.rendered[i] == R_BEAM || P.rendered[i] == R_BAR) m[i] = 0;
	for (const Preamble& p : P.pre) { for (const auto& l : p.ink) for (int i : l) m[(size_t)i] = 0; for (int i : p.signs) m[(size_t)i] = 0; }
	// (capul regăsit cu forma învățată de pe pagina gravată stă chiar pe treapta lui: pata nu mai are ce muta, împărți ori ascunde)
	const auto exact = [&] { for (size_t h = 0; h < n; h++) if (P.heads[h].face) { Tone& t = P.tone[h]; t.c = P.heads[h].c; t.skip = 0; t.near = t.odd = false; t.alt = 99; t.also.clear(); t.more.clear(); } };
	exact();
	for (size_t h = 0; h < n; h++) if (!P.tone[h].skip) {
		const Head& hd = P.heads[h];
		if (whole[h] > 0 && (split[h] || whole[h] <= 1.6 * A)) for (int i : px[h]) m[(size_t)i] = 0;
		const double g = hd.hollow ? hd.ring + 0.5 * w : 0, ra = hd.a + g, rb = hd.b + g, ca = std::cos(hd.ang), sa = std::sin(hd.ang);
		for (int y = std::max(0, (int)(hd.c.y - ra)); y <= std::min(H - 1, (int)(hd.c.y + ra)); y++) for (int x = std::max(0, (int)(hd.c.x - ra)); x <= std::min(W - 1, (int)(hd.c.x + ra)); x++) { const double dx = x - hd.c.x, dy = y - hd.c.y; if (std::hypot((dx * ca + dy * sa) / ra, (dy * ca - dx * sa) / rb) <= 1) m[(size_t)y * W + x] = 0; }
	}
	for (size_t h = 0; h < n; h++) if (given[h] == 2) for (int i : px[h]) m[(size_t)i] = 0;
	bridge(P, m);
	std::vector<Reader> R = readers(P, m);
	std::vector<std::vector<int>> unread(n); // cerneala semnului necitit al fiecărui cap
	const auto found = [&](int kind, int h, const std::vector<int>& l) { if (kind == 99) unread[(size_t)h] = l; P.found.push_back({markOf(P, l, kind == 1 ? '#' : kind == -1 ? 'b' : kind == 2 ? 'n' : '?'), h, -1, -1, 0, 0}); };
	struct Want { int h, k; double pos, left; };
	struct Step { int h; double shape, core, dy; }; // treapta capului după pata lui și după miezul lui; dy: o treaptă, în puncte
	std::vector<Step> steps;
	struct Sign { int h; double e, sum; Cell c; bool own; }; // diezele citite pe pagină, cu desenul lor
	std::vector<Sign> sharps;
	for (size_t k = 0; k < P.staves.size(); k++) {
		Reader& Q = R[k];
		std::vector<Want> want;
		for (size_t h = 0; h < n; h++) if (headSt[h] == (int)k && !P.tone[h].skip) {
			double l = 0; // (semnul stă în stânga acordului întreg)
			const Head& hd = P.heads[h];
			if (hd.stem >= 0) for (int g : P.stems[(size_t)hd.stem].heads) if (!P.tone[(size_t)g].skip) l = std::max(l, lat(hd.c - P.heads[(size_t)g].c));
			want.push_back({(int)h, (int)k, Q.pAt(P.tone[h].c.x, P.tone[h].c.y), Q.uAt(hd.c.x) - l / S - (hd.a + hd.ring) / S});
		}
		struct Cand { double e; size_t w; char kind; std::vector<int> of; double look = 0; }; // look: doar desenul, fără brațele buclei
		std::vector<Cand> cand, astray; // astray: semne limpezi, dar nu la înălțimea capului
		std::vector<char> used(Q.ink.size(), 0); // (cerneala citită deja ca ritm nu e semn)
		for (size_t i = 0; i < Q.ink.size(); i++) { const Ink& c = Q.ink[i]; used[i] = 2 * std::count_if(c.px.begin(), c.px.end(), [&](int x) { return busy[(size_t)x]; }) > (long)c.px.size(); }
		// un „3” scris deasupra ori dedesubtul notelor: poate fi un triolet
		for (const Ink& c : Q.ink) if ((c.mid() < 0 || c.mid() > 4) && c.h() >= 0.7 && c.h() <= 2.8 && c.w() >= 0.35 && c.w() <= 2) {
			const auto l = Q.look(c, "23456789bnT");
			if (l.at('3') <= 0.3 && std::all_of(l.begin(), l.end(), [&](const std::pair<const char, double>& z) { return z.first == '3' || z.second > l.at('3'); })) { const double u = (c.u0 + c.u1) / 2; auto& t = P.pre[k].trios; if (t.empty() || std::fabs(t.back() - u) > 0.5) t.push_back(u); }
		}
		for (int i = 0; i < (int)Q.ink.size(); i++) if (!used[(size_t)i]) {
			const Ink& c = Q.ink[(size_t)i];
			if (c.n < 0.08 || c.w() > 2.6 || c.h() > 4.2) continue;
			std::vector<size_t> to;
			for (size_t q = 0; q < want.size(); q++) if (c.u1 > want[q].left - 2.4 && c.u0 < want[q].left + 0.3 && c.p0 < want[q].pos + 1 && c.p1 > want[q].pos - 1) to.push_back(q);
			// (semnul despărțit de cap printr-un metru scris e al armurii noi)
			to.erase(std::remove_if(to.begin(), to.end(), [&](size_t q) { return std::any_of(P.pre[k].times.begin(), P.pre[k].times.end(), [&](const std::pair<double, std::string>& t) { return t.first > c.u1 && t.first < want[q].left; }); }), to.end());
			if (to.empty()) continue;
			for (const auto& g : Q.groups(i, used, 2.6, 4.2)) {
				if (g[0] != i) continue;
				const Ink a = Q.merge(g);
				if (a.h() < 1 || a.w() < 0.4 || a.n < 0.2) continue;
				const Knot web = knot(P, a.px, Q.st.S);
				for (char kind : {'#', 'b', 'n'}) {
					Q.mine = !web.cls || web.cls == kind; // (exemplarul nu trece peste brațele care spun alt semn)
					Glyph z = Q.sign(a, kind);
					Q.mine = true;
					const double look = z.e;
					if (web.cls) z.e += web.cls == kind ? -0.15 : 0.05; // (brațele care pleacă din buclă spun și ele ce semn e)
					if (z.e > 0.42) continue;
					for (size_t q : to) if (std::fabs(z.at - want[q].pos) <= 0.5 && a.u1 < want[q].left + 0.5) cand.push_back({z.e + 0.3 * std::max(0.0, std::fabs(z.at - want[q].pos) - 0.15) + 0.03 * std::max(0.0, want[q].left - a.u1 - 0.5) + 0.02 * ((double)g.size() - 1), q, kind, g, look});
						else if (z.e <= 0.3 && std::fabs(z.at - want[q].pos) <= 1.2 && a.u1 < want[q].left + 0.5) astray.push_back({std::fabs(z.at - want[q].pos), q, kind, g});
				}
			}
		}
		std::sort(cand.begin(), cand.end(), [](const Cand& a, const Cand& b) { return a.e < b.e; });
		std::vector<int> got(want.size(), 0);
		const auto seat = [&](const Ink& m, char kind) { return Q.sign(m, kind).at; };
		for (size_t q = 0; q < want.size(); q++) if (given[(size_t)want[q].h] == 1) got[q] = 1;
		for (const Cand& c : cand) {
			if (got[c.w] || std::any_of(c.of.begin(), c.of.end(), [&](int i) { return used[(size_t)i]; })) continue;
			double rival = 1e9; bool torn = false; // (al doilea fel, pentru aceeași cerneală; desenul și brațele buclei nu spun același semn)
			for (const Cand& d : cand) if (d.kind != c.kind && d.of == c.of) { rival = std::min(rival, d.e); torn = torn || d.look < c.look - 0.04; }
			got[c.w] = c.e <= 0.38 && c.look <= 0.42 && rival - c.e >= 0.04 && !torn ? (c.kind == '#' ? 1 : c.kind == 'b' ? -1 : 2) : 99;
			// (semnul stă chiar în fața notei lui: dacă între el și cap mai e o notă, nu se știe a cui e)
			{ const Ink m = Q.merge(c.of); int first = -1; for (size_t q = 0; q < want.size(); q++) if (q != c.w && P.heads[(size_t)want[q].h].stem != P.heads[(size_t)want[c.w].h].stem && want[q].left > m.u1 - 0.5 && Q.uAt(P.heads[(size_t)want[q].h].c.x) < want[c.w].left && std::fabs(want[q].pos - seat(m, c.kind)) <= 1 && (first < 0 || want[q].left < want[(size_t)first].left)) first = (int)q;
				if (first >= 0) { got[c.w] = 99; if (!got[(size_t)first]) got[(size_t)first] = 99; found(99, want[c.w].h, m.px); for (int i : c.of) used[(size_t)i] = 1; continue; } }
			// (topologia semnului întreg hotărăște singură: o buclă din care pleacă exact două trăsături, una în sus și una în jos, cam cât ea, la dreapta
			// ei după înclinarea scrisului, e un becar; trei ori patru trăsături lungi, cu două deodată pe rânduri și cu barele ieșite în
			// ambele părți, un diez)
			bool own = false;
			if ((got[c.w] == 99 || got[c.w] == 1) && c.of.size() == 1) {
				const Ink& m = Q.ink[(size_t)c.of[0]]; const Knot g = knot(P, m.px, Q.st.S);
				const double dy = std::fabs(Q.pAt(P.heads[(size_t)want[c.w].h].c.x, g.y) - want[c.w].pos), lo = std::min(g.side[0], g.side[1]), hi = std::max(g.side[0], g.side[1]);
				if (g.closed && dy <= 0.4) {
					const bool two = g.cls == 'n' && std::max(g.arm[1], g.arm[2]) < 0.1 && std::min(g.arm[0], g.arm[3]) >= 0.35 && hi <= 0.5; // (fără nimic de îndreptat)
					if (g.rows <= 0.6 && ((two && got[c.w] == 99) || (g.count[0] == 1 && g.count[1] == 1 && g.shift >= 0.2 && g.even >= 0.5 && lo < 0.4))) got[c.w] = 2;
					else if (dy <= 0.3 && std::count_if(g.arm, g.arm + 4, [](double v) { return v >= 0.5; }) >= 3 && g.rows >= 1.2 && lo >= 0.15 && hi <= 0.7) { got[c.w] = 1; own = true; }
				}
			}
			if (got[c.w] == 1) { int a = 0, b = 0; Sign z{want[c.w].h, c.e, 0, {}, own}; z.c = Q.cast(Q.merge(c.of), a, b, z.sum); sharps.push_back(z); }
			found(got[c.w], want[c.w].h, Q.merge(c.of).px);
			for (int i : c.of) used[(size_t)i] = 1;
			for (int i = 0; i < (int)Q.ink.size(); i++) if (!used[(size_t)i]) { const Ink a = Q.merge(c.of), & b = Q.ink[(size_t)i]; if (b.u0 > a.u0 - 0.2 && b.u1 < a.u1 + 0.2 && b.p0 > a.p0 - 0.2 && b.p1 < a.p1 + 0.2) used[(size_t)i] = 1; }
		}
		std::sort(astray.begin(), astray.end(), [](const Cand& a, const Cand& b) { return a.e < b.e; });
		for (const Cand& c : astray) if (!got[c.w] && std::none_of(c.of.begin(), c.of.end(), [&](int i) { return used[(size_t)i]; })) { got[c.w] = 99; found(99, want[c.w].h, Q.merge(c.of).px); for (int i : c.of) used[(size_t)i] = 1; }
		for (size_t q = 0; q < want.size(); q++) if (!got[q]) {
			const int h = want[q].h;
			for (const Head& f : P.heads) { const size_t g = (size_t)(&f - &P.heads[0]); if (P.tone[g].skip == 2 && f.stem == P.heads[(size_t)h].stem && std::fabs(ver(f.c - P.heads[(size_t)h].c)) < 0.35 * S) got[q] = 99; }
			if (blob[(size_t)h].n > 1.9 * A && !split[(size_t)h]) got[q] = 99; // (pata e mai mare decât un cap: s-a lipit de ceva)
			for (int i = 0; i < (int)Q.ink.size(); i++) if (!used[(size_t)i]) {
				const Ink& c = Q.ink[(size_t)i];
				// (dublul diez: o cruce mică)
				if (c.h() >= 0.6 && c.h() < 1 && c.w() >= 0.6 && c.w() <= 1.4 && c.u1 > want[q].left - 1.6 && c.u1 < want[q].left + 0.3 && std::fabs(c.mid() - want[q].pos) <= 0.5) { const Knot web = knot(P, c.px, Q.st.S); if (web.rows >= 0.3 * c.h() && web.cols >= 0.3 * c.h()) got[q] = 99; }
				if (c.h() >= 1 && c.h() <= 4 && c.w() >= 0.4 && c.w() <= 2.4 && c.n >= 0.25 && c.u1 > want[q].left - 1.6 && c.u1 < want[q].left + 0.5 && std::fabs(c.mid() - want[q].pos) <= 0.9) {
					// (orice alterație are undeva două trăsături deodată, și pe un rând, și pe o coloană, iar bucla ei stă la înălțimea capului)
					const Knot web = knot(P, c.px, Q.st.S);
					if (!Q.none(c) && (web.y != 0 ? std::fabs(Q.pAt(P.heads[(size_t)h].c.x, web.y) - want[q].pos) <= 0.75 : web.rows >= 0.1 && web.cols >= 0.1)) { got[q] = 99; found(99, h, c.px); }
				}
			}
		}
		// o armură nouă după o bară: semne la locul lor din armură, înaintea primei note, ale niciunui cap. Necitită limpede, lasă
		// armura nesigură de acolo încolo
		for (const Bar& b : P.bars) {
			const double x = (b.s.a.x + b.s.b.x) / 2;
			if (x < Q.st.x0 || x > Q.st.x0 + (double)Q.st.L[0].y.size() || std::min(b.s.a.y, b.s.b.y) > Q.st.yAt(2, x) || std::max(b.s.a.y, b.s.b.y) < Q.st.yAt(2, x)) continue;
			const double at = Q.uAt(x);
			double from = at, to = from + 9;
			for (const Want& z : want) if (z.left > from) to = std::min(to, z.left);
			bool timed = false; // (urmată de un metru nou)
			for (const auto& t : P.pre[k].times) if (t.first > from && t.first - 0.6 < to) { to = t.first - 0.6; timed = true; }
			// (scrisă chiar înaintea barei de repetiție, cu metrul ei cu tot)
			if (b.thick && !timed) { from = at - 14; to = at - 0.2; for (const Want& z : want) if (z.left < at) from = std::max(from, z.left + 1.6); }
			else if (b.thick) for (size_t t = 0; t < P.pre[k].times.size(); t++) if (std::fabs(P.pre[k].times[t].first - at - 1.3) < 0.3) { double u0 = 1e9; for (int i : P.pre[k].ink[t]) u0 = std::min(u0, Q.uAt(i % W)); if (u0 < at) { to = u0; from = at - 14; for (const Want& z : want) if (z.left < at) from = std::max(from, z.left + 1.6); } }
			std::string clef = P.pre[k].clef;
			for (const auto& t : P.pre[k].turns) if (t.first <= at) clef = t.second;
			const double shift = clef == "fa" ? 1 : clef.rfind("do", 0) == 0 ? 5 - (clef[2] - '0') - 1.5 : 0;
			int gone = 0, f = 0, odd = 0;
			char kind = 0;
			std::vector<char> u2 = used;
			for (int i = 0; i < (int)Q.ink.size(); i++) if (!u2[(size_t)i]) {
				const Ink& c = Q.ink[(size_t)i];
				if (c.u0 < from + 0.1 || c.u1 > to || c.n < 0.12 || c.mid() < -1 || c.mid() > 5) continue;
				Glyph best; Ink rest;
				for (char q : {'n', '#', 'b'}) if (q == 'n' ? !kind : !kind || kind == q) {
					Glyph g;
					if (q == 'n') { for (const auto& l : Q.groups(i, u2, 2.6, 4.2)) { Glyph o = Q.sign(Q.merge(l), 'n'); o.e += 0.02 * ((double)l.size() - 1); if (o.e < g.e) { g = o; g.of = l; } } }
					else if (std::abs(f) < 7) g = Q.signAt(i, u2, q, std::abs(f), shift, &rest);
					if (g.e < best.e) { best = g; best.cls = q; }
				}
				if (best.e > 0.36) { odd += c.h() >= 1.1 && c.h() <= 4 && c.w() >= 0.4; continue; }
				for (int j : best.of) u2[(size_t)j] = 1;
				if (best.cls == 'n') gone++; else { kind = best.cls; f += kind == '#' ? 1 : -1; }
			}
			if (gone + std::abs(f) == 0) continue;
			P.pre[k].keys.push_back({at, odd || (gone + std::abs(f) == 1 && !timed) ? 99 : f}); // (un singur semn poate fi și al unei note necitite)
		}
		// un cap rămas pe tijă: cerneală liberă cât un cap, lipită de o tijă cu capete. Rotundă și la fel de goală ca vecinul ei e
		// încă un cap al acordului; altfel numărul capetelor rămâne nesigur
		for (int i = 0; i < (int)Q.ink.size(); i++) if (!used[(size_t)i]) {
			Ink c = Q.ink[(size_t)i];
			// (linia suplimentară care trece prin cap nu e a lui)
			if (c.p1 > 4.4 || c.p0 < -0.4) { std::vector<int> l; for (int q : c.px) if (P.hr[(size_t)q] < 1.5 * S) l.push_back(q); if (l.size() > 0.4 * c.px.size() && l.size() < c.px.size()) c = Q.of(l); }
			// (un cap gol se închide în jurul hârtiei din mijloc; un accent e deschis într-o parte)
			auto ring = [&] { int side = 0; double u = 0, p = 0; for (int q : c.px) { u += Q.uAt(q % W) / (double)c.px.size(); p += Q.pAt(q % W, q / W) / (double)c.px.size(); } for (int q : c.px) { const double a = Q.uAt(q % W) - u, b = Q.pAt(q % W, q / W) - p; if (std::fabs(b) < 0.25 && std::fabs(a) > 0.3) side |= a < 0 ? 1 : 2; if (std::fabs(b) < 0.12 && std::fabs(a) < 0.15) side |= 16; if (std::fabs(a) < 0.12) side |= b < -0.1 ? 4 : b > 0.1 ? 8 : 0; } return side == 15; };
			// (pe o pagină cu capete mici, liniuțe, și cerneala căutată e mică; dar numai la cel puțin o treaptă de capul știut)
			const bool wee = c.w() < 0.6 || c.n < 0.18;
			if (c.w() < std::min(0.6, 0.8 * oneA / S) || c.w() > 3.2 || c.h() < (c.mid() > -0.3 && c.mid() < 4.3 ? 0.2 : 0.45) || c.h() > 5 || c.n < std::min(0.18, 0.5 * A / (S * S))) continue; // (în afara portativului, trăsătura subțire e linia suplimentară)
			if (c.n * S * S < 0.4 * A && !ring()) continue; // (prea puțină cerneală pentru un cap al paginii: un arc, o bucată de acoladă)
			int bh = -1; double bd = 1e18;
			for (const Want& z : want) {
				const Head& hd = P.heads[(size_t)z.h];
				// (lipită de un cap, deasupra ori dedesubtul lui, sau de tija lui: contează marginea cernelii, nu mijlocul)
				const double far = ring() ? 0.8 : 0.6;
				bool with = std::fabs((c.u0 + c.u1) / 2 - Q.uAt(hd.c.x)) < 0.5 && ((c.p1 > z.pos - far && c.p0 < z.pos + far) || (wee && std::fabs(c.mid() - z.pos) <= 1.25)); // (o liniuță la terță)
				if (!with && hd.stem >= 0) {
					const Stem& t = P.stems[(size_t)hd.stem];
					const double y0 = Q.pAt(t.tip.x, t.tip.y), y1 = Q.pAt(t.root.x, t.root.y), f = std::fabs(y1 - y0) < 0.1 ? 0 : std::max(0.0, std::min(1.0, (c.mid() - y0) / (y1 - y0))), x = Q.uAt(t.tip.x + f * (t.root.x - t.tip.x));
					with = c.p1 > std::min({y0, y1, z.pos}) - far && c.p0 < std::max({y0, y1, z.pos}) + far && c.u1 > x - 0.3 && c.u0 < x + 0.3;
				}
				if (!with || (wee && std::fabs(c.mid() - z.pos) < 0.7)) continue;
				const double d = std::fabs(z.pos - c.mid()) + 0.01 * std::fabs((c.u0 + c.u1) / 2 - Q.uAt(hd.c.x));
				if (d < bd) { bd = d; bh = z.h; }
			}
			if (bh < 0) continue;
			Tone& t = P.tone[(size_t)bh];
			const bool hol = P.heads[(size_t)bh].hollow;
			// (o coloană de capete la terță: câte unul pe spațiu, fiecare pe treapta lui)
			const int K = std::max(1, (int)std::lround(c.h() + 0.05));
			const double full = c.n / (c.w() * c.h()), gap = K > 1 ? (c.h() - 0.95) / (K - 1) : 1;
			bool good = c.w() >= 0.9 && c.w() <= 1.8 && (K == 1 ? c.h() >= 0.65 && c.h() <= 1.25 : std::fabs(gap - 1) <= 0.12) && (hol ? full >= 0.2 && full < 0.62 : full >= 0.6);
			std::vector<Pt> at;
			for (int q = 0; q < K && good; q++) {
				double x = 0, y = 0, m = 0;
				const double p = K == 1 ? c.mid() : c.p0 + 0.475 + q * gap;
				for (int j : c.px) if (std::fabs(Q.pAt(j % W, j / W) - p) <= (K == 1 ? 9 : 0.5)) { x += j % W; y += j / W; m++; }
				good = m > 0;
				if (!good) break;
				const double yy = K == 1 ? y / m : Q.st.yAt(0, x / m) + p * (Q.st.yAt(4, x / m) - Q.st.yAt(0, x / m)) / 4;
				at.push_back({x / m, yy});
			}
			if (good) t.also.insert(t.also.end(), at.begin(), at.end()); else { t.odd = true; if (K <= 3) for (int q = 0; q < K; q++) t.more.push_back(K == 1 ? c.mid() : c.p0 + 0.475 + q * gap); }
		}
		for (size_t q = 0; q < want.size(); q++) {
			Tone& t = P.tone[(size_t)want[q].h];
			// (în fața lui, peste treapta lui, trece tija unei note a altui portativ: poate fi bara unei alterații)
			if (!got[q]) for (size_t s = 0; s < P.stems.size() && !got[q]; s++) if (const Stem& z = P.stems[s]; !z.heads.empty() && headSt[(size_t)z.heads[0]] != (int)k) {
				const Pt m = (z.tip + z.root) * 0.5; const double u = Q.uAt(m.x), p0 = Q.pAt(m.x, std::min(z.tip.y, z.root.y)), p1 = Q.pAt(m.x, std::max(z.tip.y, z.root.y));
				if (u < want[q].left && u > want[q].left - 1.6 && p0 < want[q].pos + 0.5 && p1 > want[q].pos - 0.5) got[q] = 99;
			}
			t.kind = got[q];
			if (got[q] == 99 && !unread[(size_t)want[q].h].empty()) { const Ink c = Q.of(unread[(size_t)want[q].h]); int i = 0; for (char g : {'#', 'b', 'n'}) t.may[(size_t)i++] = Q.sign(c, g).e; }
			steps.push_back({want[q].h, 2 * want[q].pos, split[(size_t)want[q].h] ? 1e9 : 2 * Q.pAt(P.heads[(size_t)want[q].h].c.x, P.heads[(size_t)want[q].h].c.y), (Q.st.yAt(4, t.c.x) - Q.st.yAt(0, t.c.x)) / 8});
		}
	}
	// scribul își așază capetele puțin mai sus ori mai jos decât treapta lor, la fel pe toată pagina: deplasarea se scade. Capul
	// e sigur pe treapta lui când pata și miezul lui spun aceeași treaptă, iar pata nu e la jumătatea dintre două
	double shift = 0;
	for (int k = 0; k < 10 && steps.size() >= 15; k++) {
		std::vector<double> d;
		for (const Step& z : steps) d.push_back(z.shape - shift - std::round(z.shape - shift));
		shift += median(d);
	}
	P.shift = shift / 2;
	for (size_t h = 0; h < n; h++) if (!P.tone[h].skip && !P.tone[h].odd && !split[h] && whole[h] > 0 && whole[h] <= 1.6 * A) P.found.push_back({markOf(P, px[h], 'H'), (int)h, -1, -1, 0, 0});
	for (size_t h = 0; h < n; h++) if (const Head& z = P.heads[h]; z.hollow && !P.tone[h].skip && !P.tone[h].odd) {
		std::vector<int> l; const double ra = z.a + z.ring + 0.3 * w, rb = z.b + z.ring + 0.3 * w, ca = std::cos(z.ang), sa = std::sin(z.ang);
		for (int y = std::max(0, (int)(z.c.y - ra)); y <= std::min(H - 1, (int)(z.c.y + ra)); y++) for (int x = std::max(0, (int)(z.c.x - ra)); x <= std::min(W - 1, (int)(z.c.x + ra)); x++) if (P.closed[(size_t)y * W + x] && std::hypot(((x - z.c.x) * ca + (y - z.c.y) * sa) / ra, ((y - z.c.y) * ca - (x - z.c.x) * sa) / rb) <= 1) l.push_back(y * W + x);
		P.found.push_back({markOf(P, l, 'O'), (int)h, -1, -1, 0, 0});
	}
	// cerneala care nu poate fi linie suplimentară: capetele (elipsa paginii), tijele, grinzile, barele
	Mask solid(P.ink.size(), 0);
	for (size_t i = 0; i < solid.size(); i++) if (P.rendered[i] == R_STEM || P.rendered[i] == R_BEAM || P.rendered[i] == R_BAR) solid[i] = 2; // (1: capete)
	const auto disc = [&](Pt z, double ra, double rb, double ang) { const double ca = std::cos(ang), sa = std::sin(ang); for (int y = std::max(0, (int)(z.y - ra)); y <= std::min(H - 1, (int)(z.y + ra)); y++) for (int x = std::max(0, (int)(z.x - ra)); x <= std::min(W - 1, (int)(z.x + ra)); x++) { const double dx = x - z.x, dy = y - z.y; if (std::hypot((dx * ca + dy * sa) / ra, (dy * ca - dx * sa) / rb) <= 1) solid[(size_t)y * W + x] = 1; } };
	for (size_t h = 0; h < n; h++) if (!P.tone[h].skip) {
		const Head& hd = P.heads[h];
		if (hd.hollow) disc(hd.c, hd.a + hd.ring + 0.5 * w, hd.b + hd.ring + 0.5 * w, hd.ang);
		else if (px[h].empty() || blob[h].n < 0.4 * A) disc(hd.c, hd.a + 0.15 * S, hd.b + 0.1 * S, hd.ang);
		else for (int i : px[h]) solid[(size_t)i] = 1;
	}
	P.climbs.assign(n, {{99, 0}});
	// al doilea martor al treptei, pe portativ: cât urcă și cât coboară capul față de linii, fără tijă (coada lipită de tijă mută
	// centrul petei, nu și întinderea ei), cu abaterea și înălțimea obișnuite ale capetelor sigure de pe pagină
	struct Reach { double mid = 0, med = 0, tall = 0, lo = 99, hi = -99; };
	std::vector<Reach> reach(steps.size());
	std::array<std::vector<double>, 3> usual;
	for (size_t i = 0; i < steps.size(); i++) {
		const size_t h = (size_t)steps[i].h; const Head& hd = P.heads[h]; const Staff& st = P.staves[(size_t)headSt[h]];
		if (hd.hollow) continue;
		std::vector<double> v;
		for (int j : px[h]) {
			const Pt q{(double)(j % W), (double)(j / W)};
			if (hd.stem >= 0) { const Stem& t = P.stems[(size_t)hd.stem]; const Pt ax = (t.root - t.tip) * (1 / std::max(1.0, norm(t.root - t.tip))), e = q - t.tip; if (std::fabs(e.x * ax.y - e.y * ax.x) < 0.8 * w) continue; }
			const double y0 = st.yAt(0, q.x); v.push_back(8 * (q.y - y0) / (st.yAt(4, q.x) - y0) - shift);
		}
		if ((double)v.size() < 0.2 * A) continue;
		std::sort(v.begin(), v.end());
		const double lo = v[v.size() / 25], hi = v[v.size() - 1 - v.size() / 25], d = steps[i].shape - shift, r = std::round(d);
		reach[i] = {(lo + hi) / 2, v[v.size() / 2], hi - lo, lo, hi};
		if (std::fabs(d - r) <= 0.36 && steps[i].core < 1e9 && std::round(steps[i].core - shift) == r) { usual[0].push_back(reach[i].mid - r); usual[1].push_back(reach[i].med - r); usual[2].push_back(hi - lo); }
	}
	const Reach use = usual[0].size() < 20 ? Reach{} : Reach{median(usual[0]), median(usual[1]), median(usual[2])};
	// (un cap care stă pe o linie o depășește cu jumătate din înălțimea lui: la capetele mici ale scribului, și pragul e mic)
	if (use.tall > 0) { const double half = use.tall / 4; if (half < P.past) { P.onto *= half / P.past; P.past = half; } }
	for (const Step& z : steps) {
		Tone& t = P.tone[(size_t)z.h];
		const Head& hd = P.heads[(size_t)z.h];
		const double d = z.shape - shift;
		// (liniuța nu are pată: al doilea martor e mijlocul cernelii ei, fără tijă)
		double line = 1e9;
		if (!hd.hollow && px[(size_t)z.h].empty()) {
			std::vector<int> l; std::set<int> had;
			const auto mine = [&](int x, int y) { const Pt q{(double)x, (double)y}; if (x < 0 || y < 0 || x >= W || y >= H || !P.closed[(size_t)y * W + x] || bow[(size_t)y * W + x] || P.rendered[(size_t)y * W + x] == R_BEAM || std::hypot(q.x - hd.c.x, q.y - hd.c.y) > 0.8 * S) return false; if (hd.stem < 0) return true; const Stem& s = P.stems[(size_t)hd.stem]; return toSeg(q, s.tip, s.root) > 0.75 * w; };
			for (int y = (int)(hd.c.y - 0.3 * S); y <= hd.c.y + 0.3 * S; y++) for (int x = (int)(hd.c.x - 0.3 * S); x <= hd.c.x + 0.3 * S; x++) if (mine(x, y) && had.insert(y * W + x).second) l.push_back(y * W + x);
			for (size_t q = 0; q < l.size(); q++) for (int e : {-1, 1, -W, W}) if (mine((l[q] + e) % W, (l[q] + e) / W) && had.insert(l[q] + e).second) l.push_back(l[q] + e);
			Mom m; for (int q : l) m.add(q % W, q / W);
			if (m.n > 0) {
				Pt mid = m.mean();
				double l1, l2; Pt u; m.pca(l1, l2, u);
				if (hd.stem >= 0) {
					const Stem& s = P.stems[(size_t)hd.stem];
					const Pt ax = (s.root - s.tip) * (1 / std::max(1.0, norm(s.root - s.tip)));
					const auto side = [&](Pt q) { const Pt e = q - s.tip; return e.x * ax.y - e.y * ax.x; };
					const double cu = u.x * ax.y - u.y * ax.x, out = side(mid) * cu > 0 ? 1 : -1;
					double far = 0, near = 0, gap = 1e9; // (de-a lungul liniuței: capătul dinspre afară și cel dinspre tijă, prelungit până în axa ei dacă o atinge)
					for (int q : l) { const Pt e{(double)(q % W), (double)(q / W)}; const double t = out * dot(e - mid, u); far = std::max(far, t); near = std::min(near, t); gap = std::min(gap, std::fabs(side(e))); }
					if (gap <= w && std::fabs(cu) >= 0.3) near -= gap / std::fabs(cu);
					mid = mid + u * (out * (far + near) / 2);
				}
				line = 2 * pos((size_t)z.h, mid) - shift;
			}
		}
		t.near = std::fabs(d - std::round(d)) > 0.36 || (line < 1e9 && std::fabs(line - std::round(d)) > 0.36) || (z.core < 1e9 && std::round(z.core - shift) != std::round(d)); // (capul desfăcut din coloana lui e deja așezat după formă)
		if (t.near) t.alt = (z.core < 1e9 && std::round(z.core - shift) != std::round(d) ? std::round(z.core - shift) : std::round(d) + (d > std::round(d) ? 1 : -1)) / 2;
		if (const Reach& r = reach[(size_t)(&z - &steps[0])]; t.near && use.tall > 0 && r.tall > 0) {
			const double m = r.mid - use.mid, k = std::round(m);
			if (k >= 1 && k <= 7 && std::round(r.med - use.med) == k && std::fabs(m - k) <= 0.36 && std::fabs(r.tall / use.tall - 1) <= 0.3 && std::fabs(d - k) <= 0.75) { t.near = false; t.alt = 99; t.c.y += (k - std::round(d)) * z.dy; }
		}
		// în afara portativului: treapta vine din liniile trase de scrib
		const Staff& st = P.staves[(size_t)headSt[(size_t)z.h]];
		const Climb q = climb(P, st, t.c, hd.stem >= 0 ? -P.stems[(size_t)hd.stem].dir : 0, solid);
		t.c.y -= shift * z.dy;
		if (q.far - (q.up ? -1 : 1) * shift / 2 < 0.25) continue;
		bool sure = false;
		double v = rung(P, q, hd.hollow, px[(size_t)z.h].empty(), &sure);
		// (pata cât două capete, dar nu două: altă cerneală s-a lipit de cap — chiar linia lui suplimentară — și mijlocul ei nu e mijlocul capului)
		if (!hd.hollow && (!split[(size_t)z.h] || lone[(size_t)z.h]) && blob[(size_t)z.h].n > 1.9 * A) sure = false;
		const double y0 = st.yAt(0, t.c.x), y4 = st.yAt(4, t.c.x);
		// (lipit de ultima linie, pe o parte ori pe alta, încă un buzunar închis de hârtie în afara celui găsit: linia trece prin capul gol, iar hârtia găsită e doar o jumătate a lui)
		if (hd.hollow && q.n && v > q.n) for (double back : {1.0, -1.0}) for (double x : {-0.2, 0.0, 0.2}) {
			const Pt o{t.c.x + x * S, (q.up ? y0 - q.last * S : y4 + q.last * S) + q.tilt * x * S};
			const auto at = [&](double r) { const int xx = (int)std::lround(o.x), yy = (int)std::lround(o.y + back * r); return xx > 0 && yy > 0 && xx < W - 1 && yy < H - 1 ? yy * W + xx : -1; };
			double r = 0; while (r < 0.4 * S && (at(r) < 0 || P.ink[(size_t)at(r)] || r < 0.5 * w)) r += 0.5;
			if (r >= 0.4 * S) continue;
			std::vector<int> l{at(r)}; std::set<int> had(l.begin(), l.end());
			for (size_t k = 0; k < l.size() && l.size() < 0.6 * S * S; k++) for (int d : {-1, 1, -W, W}) { const int m = l[k] + d; if (m >= 0 && m < W * H && !P.ink[(size_t)m] && had.insert(m).second) l.push_back(m); }
			if (l.size() >= 0.03 * S * S && l.size() < 0.6 * S * S && v > q.n && !had.count((int)std::lround(hd.c.y) * W + (int)std::lround(hd.c.x))) { v = q.n; sure = false; break; }
		}
		// (capul de lângă ultima linie care trece cu cerneala de axa ei poate sta și pe linie)
		if (const Reach& r = reach[(size_t)(&z - &steps[0])]; !q.n && q.t <= 0.35 && (q.up ? r.hi : 8 - r.lo) >= -0.1 && r.tall > 0) sure = false;
		t.near = !sure; t.alt = 99;
		if (q.n && q.most <= 1.45 && q.most <= 1.7 * q.least && (q.n > 1 || q.last >= 0.45) && (hd.hollow || q.deep >= 0.17)) P.climbs[(size_t)z.h] = {{q.t, (double)q.n}};
		if (t.near) { const double o = v == q.n ? q.n + 0.5 : q.n || q.t > 0.4 ? (q.n ? q.n : 1) : 0; t.alt = q.up ? -o : 4 + o; }
		t.c.y = q.up ? y0 - v * (y4 - y0) / 4 : y4 + v * (y4 - y0) / 4;
	}
	// acordul întreg, pe fiecare tijă
	for (const Stem& t : P.stems) {
		const Pt ax = (t.root - t.tip) * (1 / std::max(1.0, norm(t.root - t.tip)));
		const auto side = [&](Pt z) { const Pt d = z - t.tip; return d.x * ax.y - d.y * ax.x > 0; };
		for (int h : t.heads) {
			Tone& m = P.tone[(size_t)h];
			const Head& hd = P.heads[(size_t)h];
			if (m.skip) continue;
			// (pata mult mai mică decât un cap al paginii: o bucată de linie suplimentară, de tijă)
			if (!hd.hollow) { if (t.heads.size() > 1 && blob[(size_t)h].n < 0.4 * A) m.odd = true; continue; }
			// (hârtia dintre două inele de aceeași parte a tijei nu e un al treilea cap: secunda stă de cealaltă parte)
			bool over = false, under = false;
			for (int o : t.heads) if (o != h && !P.tone[(size_t)o].skip && P.heads[(size_t)o].hollow && side(P.heads[(size_t)o].c) == side(hd.c)) { const double v = ver(P.heads[(size_t)o].c - hd.c) / S; over = over || (v < 0 && v > -0.8); under = under || (v > 0 && v < 0.8); }
			if (over && under) { m.skip = 1; continue; }
			if (over || under) m.odd = true;
			// (terța goală nedetectată: conturul unui cap ca el, la o treaptă deasupra ori dedesubt, e aproape întreg pe foaie)
			for (double q : {-1.0, 1.0}) {
				const double r = hd.ring / 2 + 0.5 * w, ca = std::cos(hd.ang), sa = std::sin(hd.ang);
				double best = 0;
				for (double dx = -0.15; dx <= 0.16; dx += 0.05) for (double dy = -0.1; dy <= 0.11; dy += 0.05) {
					const Pt c = hd.c + P.n0 * ((q + dy) * S) + P.d0 * (dx * S);
					int on = 0, all = 0;
					for (int k = 0; k < 40; k++) {
						const double f = 2 * PI * k / 40, x = (hd.a + r / 2) * std::cos(f), y = (hd.b + r / 2) * std::sin(f);
						const int px = (int)std::lround(c.x + x * ca - y * sa), py = (int)std::lround(c.y + x * sa + y * ca);
						if (px < 0 || py < 0 || px >= W || py >= H || P.pure[(size_t)py * W + px]) continue;
						all++; on += P.ink[(size_t)py * W + px];
					}
					if (all >= 20) best = std::max(best, (double)on / all);
				}
				const Pt c = hd.c + P.n0 * (q * S);
				const bool known = std::any_of(t.heads.begin(), t.heads.end(), [&](int o) { return !P.tone[(size_t)o].skip && std::fabs(ver(P.heads[(size_t)o].c - c)) < 0.6 * S; }) || std::any_of(m.also.begin(), m.also.end(), [&](Pt o) { return std::fabs(ver(o - c)) < 0.6 * S; });
				if (!known && best >= 0.7) m.odd = true;
			}
		}
	}
	// (două capete ale aceleiași tije nu pot sta pe aceeași treaptă: unul din ele nu e al ei)
	for (const Stem& t : P.stems) for (int a : t.heads) for (int b : t.heads) if (a < b && headSt[(size_t)a] == headSt[(size_t)b] && !P.tone[(size_t)a].skip && !P.tone[(size_t)b].skip && std::round(2 * pos((size_t)a, P.tone[(size_t)a].c)) == std::round(2 * pos((size_t)b, P.tone[(size_t)b].c))) P.tone[(size_t)a].odd = P.tone[(size_t)b].odd = true;
	exact();
	// diezul desenat neclar (un becar scris în fugă îi seamănă): sigur doar dacă scribul paginii îl desenează așa — la fel de
	// aproape de diezele ei clare cât sunt ele între ele
	const auto apart = [](const Sign& a, const Sign& b) { return a.c.gap(b.c) / std::max(1e-9, a.sum + b.sum); };
	const auto close = [&](const Sign& a) { double d = 1e9; for (const Sign& b : sharps) if (&a != &b && b.e <= 0.25) d = std::min(d, apart(a, b)); return d; };
	std::vector<double> self;
	for (const Sign& a : sharps) if (a.e <= 0.25) if (const double d = close(a); d < 1e9) self.push_back(d);
	std::sort(self.begin(), self.end());
	const double lim = self.empty() ? 0 : self[(size_t)(0.8 * (double)(self.size() - 1))];
	for (const Sign& a : sharps) if (!a.own && a.e > 0.25 && close(a) > lim) P.tone[(size_t)a.h].kind = 99;
}

// desenul unei pauze: 'q' pătrime, 'e' / 's' / 't' unu, două, trei cârlige; 0 dacă niciunul nu se desprinde. Al doilea martor
// al duratei: ecuația măsurii spune cât lipsește, forma spune ce semn e
char restShape(const Page& P, int k, const std::vector<int>& px, double* e) {
	Reader R{P, P.staves[(size_t)k], {}};
	const Ink c = R.of(px);
	auto l = R.look(c, "qest");
	const auto size = [&](char g, double h0, double h1) { l[g] += 0.3 * (Reader::off(c.h(), h0, h1) + Reader::off(c.w(), 0.4, 1.9)); };
	size('q', 2.2, 3.4); size('e', 1.3, 2.2); size('s', 2.2, 3.4); size('t', 3.2, 4.4);
	std::vector<std::pair<double, char>> v;
	for (const auto& z : l) v.push_back({z.second, z.first});
	std::sort(v.begin(), v.end());
	if (e) { e[0] = v[0].first; e[1] = v[1].first; }
	return v[0].first <= 0.26 && v[1].first >= v[0].first + 0.05 ? v[0].second : 0;
}

// cifra unui tuplet (3, 5, 6, 7), scrisă lângă note; 0 dacă nu e una, clar
char digitShape(const Page& P, int k, const std::vector<int>& px, double* e) {
	Reader R{P, P.staves[(size_t)k], {}};
	const auto l = R.look(R.of(px), "23456789bneTqest");
	char best = 0; double lo = 1e9, next = 1e9;
	for (const auto& z : l) if (z.second < lo) { next = lo; lo = z.second; best = z.first; } else next = std::min(next, z.second);
	if (e) *e = lo;
	return lo <= 0.32 && next >= lo + 0.03 && std::strchr("3567", best) ? best : 0;
}

// numărul unei volte (1, 2, 3); 0 dacă nu se citește
int voltaDigit(const Page& P, int k, const std::vector<int>& px, double* e) {
	Reader R{P, P.staves[(size_t)k], {}};
	const auto l = R.look(R.of(px), "1234");
	char best = 0; double lo = 1e9;
	for (const auto& z : l) if (z.second < lo) { lo = z.second; best = z.first; }
	if (e) *e = lo;
	return lo <= 0.4 && best != '4' ? best - '0' : 0;
}

} // namespace e2
