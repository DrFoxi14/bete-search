// IDSR · port C++17 · lines.js §7 (lanțuri: capete, netezire, cârlige, dubluri) și §8 (punți peste goluri, linii
// punctate), 1:1 cu JS. Stratul 1: doar conexitatea cernelii, nicio interpretare muzicală.
#pragma STDC FP_CONTRACT OFF

#include <unordered_map>
#include <unordered_set>

#include "lines.hpp"

namespace lines {

namespace {
std::vector<double> widsOf(const Pts& pts) { std::vector<double> v; for (const auto& p : pts) if (p->wid > 0) v.push_back(p->wid); return v; }
}

// ------------------------------------------------------------------ 7. capătul unui lanț
End endInfo(const Pts& pts, int end) {
	const size_t n = pts.size();
	const PtP& E = end == 1 ? pts[n - 1] : pts[0];
	End r; r.x = E->x; r.y = E->y; r.dx = 0; r.dy = 0; r.len = 0; r.p = E;
	if (n < 2) return r;
	const double Ltot = chainLen(pts);
	const double Lw = js::min2(8 * js::max2(0.75 * PX, js::orv(E->sig, 1)), js::max2(2 * PX, 0.7 * Ltot));
	std::vector<const Pt*> win{E.get()};
	double acc = 0; long i = end == 1 ? (long)n - 1 : 0; const Pt* prev = E.get();
	const long stepI = end == 1 ? -1 : 1;
	while (true) {
		const long ni = i + stepI;
		if (ni < 0 || ni >= (long)n) break;
		acc += js::hypot(pts[ni]->x - prev->x, pts[ni]->y - prev->y);
		prev = pts[ni].get(); i = ni; win.push_back(prev);
		if (acc >= Lw) break;
	}
	double mx = 0, my = 0;
	for (const Pt* p : win) { mx += p->x; my += p->y; }
	mx /= win.size(); my /= win.size();
	double sxx = 0, syy = 0, sxy = 0;
	for (const Pt* p : win) { const double a = p->x - mx, b = p->y - my; sxx += a * a; syy += b * b; sxy += a * b; }
	const double th = 0.5 * js::atan2(2 * sxy, sxx - syy);
	double ux = js::cos(th), uy = js::sin(th);
	const Pt* far = win.back();
	if ((E->x - far->x) * ux + (E->y - far->y) * uy < 0) { ux = -ux; uy = -uy; }
	const double span = js::hypot(E->x - far->x, E->y - far->y);
	if (span < 1e-6) return r;
	const double t = (E->x - mx) * ux + (E->y - my) * uy;
	r.x = mx + t * ux; r.y = my + t * uy; r.dx = ux; r.dy = uy; r.len = span;
	return r;
}

void smoothCoarse(Chain& ch) {
	Pts& pts = ch.pts; const size_t n = pts.size();
	if (n < 3) return;
	bool any = false; for (const auto& p : pts) if (p->d > 1) { any = true; break; }
	if (!any) return;
	const std::vector<double> s = arcLengths(pts);
	std::vector<double> X(n), Y(n);
	for (size_t i = 0; i < n; i++) { X[i] = pts[i]->x; Y[i] = pts[i]->y; }
	for (size_t i = 0; i < n; i++) {
		Pt& p = *pts[i];
		if (p.d <= 1) continue;
		const double half = js::max2(1.5 * p.d, 0.5 * (p.c > 0 ? p.A / p.c : 0));
		double sx = 0, sy = 0; int c = 0;
		size_t lo, hi;
		for (lo = i; lo > 0 && s[i] - s[lo - 1] <= half; lo--);
		for (hi = i; hi < n - 1 && s[hi + 1] - s[i] <= half; hi++);
		for (size_t j = lo; j <= hi; j++) { sx += X[j]; sy += Y[j]; c++; }
		p.x = sx / c; p.y = sy / c;
	}
}

void trimHooks(Chain& ch) {
	const double mw = median(widsOf(ch.pts));
	if (mw > 0) {
		for (int g = 0; g < 4 && ch.pts.size() > 3 && ch.pts.back()->wid < 0.55 * mw; g++) ch.pts.pop_back();
		for (int g = 0; g < 4 && ch.pts.size() > 3 && ch.pts[0]->wid < 0.55 * mw; g++) ch.pts.erase(ch.pts.begin());
		ch.pts[0] = copyGap(ch.pts[0], false);
	}
	for (int end = 0; end <= 1; end++) {
		for (int guard = 0; guard < 12; guard++) {
			Pts& pts = ch.pts; const size_t n = pts.size();
			if (n < 6) break;
			const Pt& E = end == 1 ? *pts[n - 1] : *pts[0];
			auto idx = [&](size_t k) { return end == 1 ? n - 1 - k : k; };
			const double uw = U(js::orv(js::orv(mw, E.wid), 0)), a0 = js::max2(2 * PX, uw), a1 = js::max2(a0 + 2 * PX, 6 * uw);
			double acc = 0; size_t k = 1; std::vector<const Pt*> ref;
			for (; k < n; k++) {
				acc += js::hypot(pts[idx(k)]->x - pts[idx(k - 1)]->x, pts[idx(k)]->y - pts[idx(k - 1)]->y);
				if (acc >= a0) ref.push_back(pts[idx(k)].get());
				if (acc >= a1 || (double)k >= n / 2.0) break;
			}
			if (ref.size() < 3) break;
			double mx = 0, my = 0; for (const Pt* p : ref) { mx += p->x; my += p->y; } mx /= ref.size(); my /= ref.size();
			double sxx = 0, syy = 0, sxy = 0;
			for (const Pt* p : ref) { const double a = p->x - mx, b = p->y - my; sxx += a * a; syy += b * b; sxy += a * b; }
			const double th = 0.5 * js::atan2(2 * sxy, sxx - syy), ux = js::cos(th), uy = js::sin(th);
			const double off = js::abs(-(E.x - mx) * uy + (E.y - my) * ux);
			const double lim = 0.3 * PX + 0.25 * U(js::orv(E.wid, 1));
			if (off <= lim) break;
			if (end == 1) pts.pop_back(); else { pts.erase(pts.begin()); pts[0] = copyGap(pts[0], false); }
		}
	}
}

std::vector<ChainP> dedupe(std::vector<ChainP>& objs, int w, int h) {
	{
		std::vector<std::pair<double, ChainP>> keyed;
		for (auto& ch : objs) keyed.emplace_back(chainLen(ch->pts), ch);
		js::sortBy(keyed, [](const std::pair<double, ChainP>& a, const std::pair<double, ChainP>& b) { return b.first - a.first; });
		for (size_t i = 0; i < objs.size(); i++) objs[i] = keyed[i].second;
	}
	std::vector<uint8_t> claim((size_t)w * h, 0); F32 cAng((size_t)w * h);
	std::vector<ChainP> out;
	auto tang = [](const Pts& pts, size_t i) {
		const Pt& a = *pts[i >= 2 ? i - 2 : 0]; const Pt& b = *pts[std::min(pts.size() - 1, i + 2)];
		return js::atan2(b.y - a.y, b.x - a.x);
	};
	for (const ChainP& ch : objs) {
		const Pts& pts = ch->pts; const size_t n = pts.size();
		std::vector<uint8_t> dup(n, 0);
		size_t nd = 0;
		for (size_t i = 0; i < n; i++) {
			const Pt& p = *pts[i];
			const double r = js::max2(1.5 * PX, 0.5 * js::orv(p.wid, 0)); const int R = (int)js::ceil(r);
			const double ta = tang(pts, i); const int cx = (int)js::round(p.x), cy = (int)js::round(p.y);
			bool found = false;
			for (int yy = std::max(0, cy - R); yy <= std::min(h - 1, cy + R) && !found; yy++) {
				for (int xx = std::max(0, cx - R); xx <= std::min(w - 1, cx + R); xx++) {
					const size_t k = (size_t)yy * w + xx;
					if (!claim[k] || js::hypot(xx - p.x, yy - p.y) > r) continue;
					double da = js::mod(js::abs(ta - cAng[k]), js::PI); da = js::min2(da, js::PI - da);
					if (da < 15 * DEG) { dup[i] = 1; nd++; found = true; break; }
				}
			}
		}
		if ((double)nd > 0.7 * n) continue;
		Pts run;
		auto flush = [&]() { if (run.size() >= 2) { auto c = std::make_shared<Chain>(); c->pts = run; c->closed = false; out.push_back(c); } run.clear(); };
		for (size_t i = 0; i < n; i++) {
			if (dup[i]) { flush(); continue; }
			run.push_back(run.empty() ? copyGap(pts[i], false) : pts[i]);
		}
		if (nd == 0 && ch->closed) { out.push_back(ch); run.clear(); } else flush();
		for (size_t i = 0; i < n; i++) {
			if (dup[i]) continue;
			const double k = js::round(pts[i]->y) * w + js::round(pts[i]->x);
			if (k >= 0 && k < (double)w * h) { claim[(size_t)k] = 1; cAng[(size_t)k] = tang(pts, i); }
		}
	}
	return out;
}

bool nearClaim(const std::vector<uint8_t>& claim, int w, int h, double x, double y, double r) {
	const int R = (int)js::ceil(r), cx = (int)js::round(x), cy = (int)js::round(y);
	for (int yy = std::max(0, cy - R); yy <= std::min(h - 1, cy + R); yy++)
		for (int xx = std::max(0, cx - R); xx <= std::min(w - 1, cx + R); xx++)
			if (claim[(size_t)yy * w + xx] && js::hypot(xx - x, yy - y) <= r) return true;
	return false;
}

// ------------------------------------------------------------------ 8. punți peste goluri
namespace {

using Grid = std::unordered_map<int64_t, std::vector<int>>;
inline int64_t cellKey(double gx_, double gy_) { return js::key2(gx_, gy_); }

struct Align { bool ok = false; double dist = 0, score = 0; };

} // namespace

std::vector<ChainP> bridge(const std::vector<ChainP>& chains, const std::vector<Token>& tokens, const Opts& o) {
	const double baseTol = o.gapAngle * DEG;
	if (!(o.gapRatio > 0)) return chains;
	auto G = [&](double t) { return gapOf(o, t); };
	std::vector<ChainP> live = chains;

	auto compatible = [&](const End& a, const End& b) -> bool {
		if (o.edge) return a.p->nx * b.p->nx + a.p->ny * b.p->ny > js::cos(45 * DEG);
		if (a.p->pol != b.p->pol) return false;
		if (a.tokenLine != b.tokenLine) return true;
		if (a.hasPts && b.hasPts && a.Lc < 4 * U(a.mw) && b.Lc < 4 * U(b.mw)) return true;
		const double wa = a.mw, wb = b.mw;
		if (wa > 0 && wb > 0 && js::max2(wa, wb) / js::min2(wa, wb) > 2.2) return false;
		return true;
	};

	auto alignScore = [&](const End& a, const End& b) -> Align {
		Align r;
		if (a.len == 0 || b.len == 0) return r;
		const double vx = b.x - a.x, vy = b.y - a.y, dist = js::hypot(vx, vy);
		const double tolA = baseTol + js::atan2(1, a.len), tolB = baseTol + js::atan2(1, b.len);
		const double par = angBetween(a.dx, a.dy, -b.dx, -b.dy);
		if (par > js::max2(tolA, tolB)) return r;
		if (dist < PX) { r.ok = true; r.dist = dist; r.score = dist + par; return r; }
		const double latAbs = 0.5 * js::max({PX, js::orv(a.mw, 0), js::orv(b.mw, 0)}) + 0.5 * PX;
		const double latA = js::abs(-vx * a.dy + vy * a.dx), latB = js::abs(-vx * b.dy + vy * b.dx);
		const double fwdA = vx * a.dx + vy * a.dy, fwdB = -(vx * b.dx + vy * b.dy);
		if (fwdA < -latAbs || fwdB < -latAbs) return r;
		const bool shortA = a.len < 4 * U(a.mw), shortB = b.len < 4 * U(b.mw);
		auto Lp = [](const End& e) { return e.hasPts ? e.Lc : e.len; };
		if (Lp(a) < js::max2(1.5 * PX, 0.75 * U(a.mw)) || Lp(b) < js::max2(1.5 * PX, 0.75 * U(b.mw))) return r;
		const double capLat = 3 * U(js::max2(js::orv(a.mw, 0), js::orv(b.mw, 0))) + PX;
		auto latOK = [&](double lat, double tol) { return lat <= js::max2(latAbs, js::min2(dist * js::tan(tol), capLat)); };
		double latM = 0;
		if (shortA && shortB) {
			double mx = a.dx - b.dx, my = a.dy - b.dy; const double ml = js::orv(js::hypot(mx, my), 1); mx /= ml; my /= ml;
			latM = js::abs(-vx * my + vy * mx);
			if (latM > latAbs) return r;
		} else if (shortA) { if (!latOK(latB, tolB)) return r; }
		else if (shortB) { if (!latOK(latA, tolA)) return r; }
		else if (!latOK(latA, tolA) || !latOK(latB, tolB)) return r;
		r.ok = true; r.dist = dist;
		r.score = dist + 2 * (shortA && shortB ? 2 * latM : (shortA ? 0 : latA) + (shortB ? 0 : latB)) + par * dist;
		return r;
	};

	// 8a'. linii întrerupte (șiruri uniforme de ≥ 3 liniuțe peste hârtie albă)
	auto joinDashes = [&]() -> int {
		struct It { int ci; double L, mw, cx, cy; End e[2]; };
		std::vector<It> it;
		for (size_t ci = 0; ci < live.size(); ci++) {
			const Chain& ch = *live[ci];
			if (ch.closed || ch.tokenLine || ch.pts.size() < 2) continue;
			const double L = chainLen(ch.pts), mw = median(widsOf(ch.pts));
			if (!(L > 0) || fitLine(ch.pts).maxDev > tolS(o, L, mw)) continue;
			double cx = 0, cy = 0; for (const auto& p : ch.pts) { cx += p->x; cy += p->y; }
			It d; d.ci = (int)ci; d.L = L; d.mw = mw; d.cx = cx / ch.pts.size(); d.cy = cy / ch.pts.size();
			for (int end = 0; end < 2; end++) { End e = endInfo(ch.pts, end); e.ci = (int)ci; e.end = end; e.mw = mw; e.hasPts = true; e.Lc = L; d.e[end] = e; }
			it.push_back(d);
		}
		if (it.size() < 3) return 0;
		std::vector<double> mws; for (const auto& d : it) mws.push_back(js::orv(d.mw, 0));
		const double cell = js::max2(4 * PX, G(median(mws)));
		std::unordered_map<int64_t, std::vector<std::pair<int, int>>> grid;
		for (size_t k = 0; k < it.size(); k++) for (int end = 0; end < 2; end++) {
			const End& e = it[k].e[end];
			grid[cellKey(js::floor(e.x / cell), js::floor(e.y / cell))].emplace_back((int)k, end);
		}
		struct BB { int k2, end2; double score, gap; };
		std::unordered_map<int, BB> best;
		for (size_t k = 0; k < it.size(); k++) for (int end = 0; end < 2; end++) {
			const It& d = it[k]; const End& a = d.e[end];
			const double gxa = js::floor(a.x / cell), gya = js::floor(a.y / cell); const double gr = js::ceil(G(2.2 * U(d.mw)) / cell);
			bool has = false; BB bb{};
			for (double yy = gya - gr; yy <= gya + gr; yy++) for (double xx = gxa - gr; xx <= gxa + gr; xx++) {
				auto f = grid.find(cellKey(xx, yy)); if (f == grid.end()) continue;
				for (const auto& ke : f->second) {
					const int k2 = ke.first, end2 = ke.second;
					if (k2 == (int)k) continue;
					const It& d2 = it[k2]; const End& b = d2.e[end2];
					if (a.p->pol != b.p->pol || !(d.mw > 0 && d2.mw > 0) || js::max2(d.mw, d2.mw) > 1.35 * js::min2(d.mw, d2.mw) + 0.3 * PX) continue;
					const Align al = alignScore(a, b); if (!al.ok) continue;
					const double mw = U(js::max2(d.mw, d2.mw)), mn = js::min2(d.L, d2.L);
					if (al.dist > G(js::min2(d.mw, d2.mw)) || js::max2(0, al.dist - mw - PX) > 2 * js::max2(mw + PX, mn)) continue;
					if (o.covered && o.covered(a, b.x, b.y)) continue;
					if (o.freeEnd && !(o.freeEnd(a) && o.freeEnd(b))) continue;
					if (!has || al.score < bb.score) { has = true; bb = BB{k2, end2, al.score, js::hypot(d2.cx - d.cx, d2.cy - d.cy)}; }
				}
			}
			if (has) best[(int)k * 2 + end] = bb;
		}
		std::unordered_map<int, BB> lnk;
		for (const auto& kv : best) {
			auto back = best.find(kv.second.k2 * 2 + kv.second.end2);
			if (back != best.end() && back->second.k2 * 2 + back->second.end2 == kv.first) lnk[kv.first] = kv.second;
		}
		std::vector<uint8_t> seen(it.size(), 0);
		std::unordered_set<int> consumed;
		std::vector<ChainP> next;
		int made = 0;
		for (size_t k = 0; k < it.size(); k++) {
			if (seen[k]) continue;
			const int nl = (int)lnk.count((int)k * 2) + (int)lnk.count((int)k * 2 + 1);
			if (nl == 2) continue;
			struct Q { int k, outEnd; };
			std::vector<Q> seq; std::vector<double> gaps;
			int cur = (int)k, inEnd = nl == 1 ? (!lnk.count((int)k * 2) ? 0 : 1) : 0;
			for (size_t guard = 0; guard < it.size() && !seen[cur]; guard++) {
				seen[cur] = 1; const int outEnd = 1 - inEnd; seq.push_back(Q{cur, outEnd});
				auto l = lnk.find(cur * 2 + outEnd); if (l == lnk.end()) break;
				gaps.push_back(l->second.gap); cur = l->second.k2; inEnd = l->second.end2;
			}
			if (seq.size() < 3) continue;
			std::vector<double> Ls; for (const auto& q : seq) Ls.push_back(it[q.k].L);
			const double mL = median(Ls), mG = median(gaps);
			std::vector<bool> okL, okG;
			for (double v : Ls) okL.push_back(js::abs(v - mL) <= 0.5 * mL);
			for (double v : gaps) okG.push_back(js::abs(v - mG) <= js::max2(PX, 0.35 * mG));
			std::vector<std::vector<Q>> runs; std::vector<Q> run;
			for (size_t j = 0; j < seq.size(); j++) {
				if (!okL[j]) { if (run.size()) runs.push_back(run); run.clear(); continue; }
				if (run.size() && !okG[j - 1]) { runs.push_back(run); run.clear(); }
				run.push_back(seq[j]);
			}
			if (run.size()) runs.push_back(run);
			for (const auto& r : runs) {
				if (r.size() < 3) continue;
				Pts pts;
				for (size_t j = 0; j < r.size(); j++) {
					const Chain& ch = *live[it[r[j].k].ci];
					Pts pp = ch.pts; if (r[j].outEnd != 1) std::reverse(pp.begin(), pp.end());
					if (j == 0) pts = pp;
					else { pts.push_back(copyGap(pp[0], true)); pts.insert(pts.end(), pp.begin() + 1, pp.end()); }
					consumed.insert(it[r[j].k].ci);
				}
				auto c = std::make_shared<Chain>(); c->pts = std::move(pts); c->closed = false; c->dashed = true;
				next.push_back(c);
				made++;
			}
		}
		if (made) {
			std::vector<ChainP> nl;
			for (size_t i = 0; i < live.size(); i++) if (!consumed.count((int)i)) nl.push_back(live[i]);
			nl.insert(nl.end(), next.begin(), next.end());
			live = std::move(nl);
		}
		return made;
	};

	// 8a. capăt-cu-capăt, cel mai bun scor primul, repetat până nu mai schimbă nimic
	auto joinEnds = [&]() -> int {
		int total = 0;
		bool hasFresh = false; std::unordered_set<const Chain*> fresh;
		for (int pass = 0; pass < 40; pass++) {
			std::vector<double> lens; for (const auto& ch : live) lens.push_back(chainLen(ch->pts));
			std::vector<End> ends;
			for (size_t ci = 0; ci < live.size(); ci++) {
				const Chain& ch = *live[ci];
				if (ch.closed || ch.pts.size() < 2) continue;
				const double mw = median(widsOf(ch.pts)); const bool tl = ch.tokenLine;
				for (int end = 0; end < 2; end++) { End e = endInfo(ch.pts, end); e.ci = (int)ci; e.end = end; e.mw = mw; e.tokenLine = tl; e.hasPts = true; e.Lc = lens[ci]; ends.push_back(e); }
			}
			auto gapLim = [&](const End& a, const End& b) { const double g = G(js::max2(js::orv(a.mw, 0), js::orv(b.mw, 0))); return js::max2(g, js::min2(3 * g, 0.25 * js::min2(lens[a.ci], lens[b.ci]))); };
			auto legacyWhite = [&](const End& a, const End& b, double dist, double mn, double mw) -> bool {
				if (!o.covered) return true;
				if (mn >= 4 * G(mw)) return true;
				if (o.turnsAway && !(a.tokenLine || b.tokenLine) && dist > 2 * PX &&
						(o.turnsAway(a, (b.x - a.x) / dist, (b.y - a.y) / dist) || o.turnsAway(b, (a.x - b.x) / dist, (a.y - b.y) / dist))) return false;
				if (mn + mw < 3 * mw && !(a.tokenLine || b.tokenLine)) return false;
				if (!(a.tokenLine || b.tokenLine) && a.mw > 0 && b.mw > 0 && js::max2(a.mw, b.mw) > 1.35 * js::min2(a.mw, b.mw) + 0.3 * PX) return false;
				return js::max2(0, dist - mw - PX) <= js::max2(mw + PX, 0.9 * mn);
			};
			auto whiteOK = [&](const End& a, const End& b, double dist) -> bool {
				const double mn = js::min2(lens[a.ci], lens[b.ci]), mw = U(js::max2(js::orv(a.mw, 0), js::orv(b.mw, 0)));
				auto blob = [&](const End& e) { return !e.tokenLine && js::orv(e.mw, 0) > 2 * PX && lens[e.ci] + e.mw < 2.5 * e.mw; };
				if (blob(a) || blob(b)) return false;
				if (dist <= js::max2(PX, 0.5 * mw)) return true;
				if (o.covered && o.covered(a, b.x, b.y)) return dist <= G(js::min2(js::orv(a.mw, 1), js::orv(b.mw, 1)));
				if (o.coveredOnly) return false;
				const bool dotted = a.tokenLine || b.tokenLine;
				if (!dotted && !(o.bridgeWhite || o.edge)) return false;
				return legacyWhite(a, b, dist, mn, mw);
			};
			auto reach = [&](const End& e) { return 3 * G(2.2 * U(js::orv(e.mw, 0))); };
			std::vector<double> emw; for (const auto& e : ends) emw.push_back(js::orv(e.mw, 0));
			const double cell = js::max2(4 * PX, 3 * G(median(emw)));
			Grid grid;
			for (size_t k = 0; k < ends.size(); k++) grid[cellKey(js::floor(ends[k].x / cell), js::floor(ends[k].y / cell))].push_back((int)k);
			struct Cand { int ka, kb; double score; };
			std::vector<Cand> cands;
			auto isFresh = [&](const End& e) { return !hasFresh || fresh.count(live[e.ci].get()) > 0; };
			for (size_t k0 = 0; k0 < ends.size(); k0++) {
				const End& e0 = ends[k0];
				if (!isFresh(e0)) continue;
				const double gxa = js::floor(e0.x / cell), gya = js::floor(e0.y / cell), gr = js::ceil(reach(e0) / cell);
				for (double yy = gya - gr; yy <= gya + gr; yy++) for (double xx = gxa - gr; xx <= gxa + gr; xx++) {
					auto f = grid.find(cellKey(xx, yy)); if (f == grid.end()) continue;
					for (int k1 : f->second) {
						if (k1 == (int)k0 || (k1 < (int)k0 && isFresh(ends[k1]))) continue;
						const int ka = std::min((int)k0, k1), kb = std::max((int)k0, k1);
						const End& a = ends[ka]; const End& b = ends[kb];
						if (a.ci == b.ci) {
							if (chainLen(live[a.ci]->pts) < 3 * G(a.mw)) continue;
						}
						if (a.len == 0 || b.len == 0) continue;
						const double dist = js::hypot(b.x - a.x, b.y - a.y);
						if (dist > gapLim(a, b)) continue;
						if (!compatible(a, b)) continue;
						const Align al = alignScore(a, b); if (!al.ok) continue;
						if (!whiteOK(a, b, dist)) continue;
						cands.push_back(Cand{ka, kb, al.score});
					}
				}
			}
			js::sortBy(cands, [](const Cand& p, const Cand& q) { return p.score - q.score; });
			std::unordered_set<int> endUsed, chainTouched, consumed;
			int merged = 0;
			std::vector<ChainP> next;
			for (const Cand& c : cands) {
				const End& a = ends[c.ka]; const End& b = ends[c.kb];
				if (endUsed.count(c.ka) || endUsed.count(c.kb)) continue;
				if (chainTouched.count(a.ci) || chainTouched.count(b.ci)) continue;
				endUsed.insert(c.ka); endUsed.insert(c.kb);
				chainTouched.insert(a.ci); chainTouched.insert(b.ci);
				if (a.ci == b.ci) { live[a.ci]->closed = true; live[a.ci]->gapClose = true; merged++; continue; }
				const Chain& A = *live[a.ci]; const Chain& B = *live[b.ci];
				Pts pa = A.pts; if (a.end != 1) std::reverse(pa.begin(), pa.end());
				Pts pb = B.pts; if (b.end != 0) std::reverse(pb.begin(), pb.end());
				auto nc = std::make_shared<Chain>();
				nc->pts = pa; nc->pts.push_back(copyGap(pb[0], true)); nc->pts.insert(nc->pts.end(), pb.begin() + 1, pb.end());
				nc->closed = false; nc->tokenLine = A.tokenLine && B.tokenLine;
				next.push_back(nc);
				consumed.insert(a.ci); consumed.insert(b.ci);
				merged++;
			}
			std::vector<ChainP> nl;
			for (size_t i = 0; i < live.size(); i++) if (!consumed.count((int)i)) nl.push_back(live[i]);
			nl.insert(nl.end(), next.begin(), next.end());
			live = std::move(nl);
			hasFresh = true; fresh.clear(); for (const auto& c : next) fresh.insert(c.get());
			total += merged;
			if (!merged) break;
		}
		return total;
	};

	const bool useTok = o.dotted && tokens.size() > 0;

	// 8b. puncte izolate absorbite la capetele liniilor
	std::vector<uint8_t> freeT(tokens.size(), 1);
	std::vector<double> twid; for (const auto& t : tokens) twid.push_back(js::orv(t.wid, 0));
	const double tcell = js::max2(4 * PX, G(median(twid)));
	Grid tgrid;
	for (size_t k = 0; k < tokens.size(); k++) tgrid[cellKey(js::floor(tokens[k].x / tcell), js::floor(tokens[k].y / tcell))].push_back((int)k);
	auto nearTokens = [&](double x, double y, double r) {
		const double gxa = js::floor(x / tcell), gya = js::floor(y / tcell), gr = js::max2(1, js::ceil(r / tcell));
		std::vector<int> out;
		for (double yy = gya - gr; yy <= gya + gr; yy++) for (double xx = gxa - gr; xx <= gxa + gr; xx++) {
			auto f = tgrid.find(cellKey(xx, yy)); if (f != tgrid.end()) for (int k : f->second) if (freeT[k]) out.push_back(k);
		}
		return out;
	};
	auto spacingOf = [&](const Chain& ch) -> double {
		std::vector<const Pt*> t; for (const auto& p : ch.pts) if (p->tok) t.push_back(p.get());
		if (t.size() < 2) return 0;
		double s = 0; for (size_t i = 1; i < t.size(); i++) s += js::hypot(t[i]->x - t[i - 1]->x, t[i]->y - t[i - 1]->y);
		return s / (t.size() - 1);
	};
	auto grow = [&](Chain& ch) -> bool {
		bool grew = false;
		for (int end = 0; end <= 1; end++) {
			for (int itn = 0; itn < 10000; itn++) {
				if (ch.closed) break;
				End e = endInfo(ch.pts, end);
				if (e.len == 0) break;
				if (!ch.tokenLine) {
					Pts solid; for (const auto& p : ch.pts) if (!p->tok) solid.push_back(p);
					if (solid.size() >= 2) {
						const End es = endInfo(solid, end);
						if (es.len > 0) { e.dx = es.dx; e.dy = es.dy; e.hasRef = true; e.refX = es.x; e.refY = es.y; e.len = es.len; }
					}
				}
				const double sp = ch.tokenLine ? spacingOf(ch) : 0;
				double solidLen = 0, mwS = 0;
				if (!ch.tokenLine) {
					Pts solid; for (const auto& p : ch.pts) if (!p->tok) solid.push_back(p);
					mwS = median(widsOf(solid));
					solidLen = chainLen(solid);
					if (mwS > 2 * PX && solidLen + mwS < 2.5 * mwS) break;
				}
				const double tol = baseTol + js::atan2(1, e.len);
				int best = -1; double bd = js::INF;
				for (int k : nearTokens(e.x, e.y, G(2.2 * U(js::orv(e.p->wid, 0))))) {
					const Token& t = tokens[k];
					if (!o.edge && t.pol != e.p->pol) continue;
					const double vx = t.x - e.x, vy = t.y - e.y, dist = js::hypot(vx, vy);
					if (dist > G(js::max2(js::orv(t.wid, 0), js::orv(e.p->wid, 0))) || dist < 0.5 * PX) continue;
					if (!ch.tokenLine && dist > js::max2(4 * U(mwS), 0.6 * solidLen)) continue;
					if (sp > 0 && (dist > 1.6 * sp || dist < 0.55 * sp)) continue;
					if (ch.tokenLine && js::max2(t.sig, e.p->sig) / js::min2(t.sig, e.p->sig) > 2.01) continue;
					if (angBetween(e.dx, e.dy, vx / dist, vy / dist) > tol) continue;
					const double mw = U(js::orv(e.p->wid, 0));
					const double latMax = ch.tokenLine ? js::max2(1.5, 0.2 * dist) : js::max2(0.75, 0.35 * mw + 0.5);
					if (js::abs(-vx * e.dy + vy * e.dx) > latMax) continue;
					if (e.hasRef && js::abs(-(t.x - e.refX) * e.dy + (t.y - e.refY) * e.dx) > latMax) continue;
					if (!ch.tokenLine && (t.wid > 2.2 * mw + 1 || t.wid < 0.4 * mw)) continue;
					if (!ch.tokenLine && dist > 2 * mw + PX && !(o.covered && o.covered(e, t.x, t.y))) continue;
					if (dist < bd) { bd = dist; best = k; }
				}
				if (best < 0) break;
				freeT[best] = 0; grew = true;
				const Token& t = tokens[best];
				auto np = std::make_shared<Pt>();
				np->x = t.x; np->y = t.y; np->nx = -e.dy; np->ny = e.dx; np->S = t.S; np->sig = t.sig; np->pol = t.pol; np->wid = t.wid; np->A = 0; np->c = t.c; np->tok = true; np->gap = true;
				if (end == 1) ch.pts.push_back(np);
				else { ch.pts[0]->gap = true; np->gap = false; ch.pts.insert(ch.pts.begin(), np); }
			}
		}
		return grew;
	};
	// 8c. linii formate doar din puncte
	std::vector<int> order(tokens.size()); for (size_t k = 0; k < tokens.size(); k++) order[k] = (int)k;
	js::sortBy(order, [&](int a, int b) { return tokens[b].S - tokens[a].S; });
	auto seedTokenLines = [&]() -> int {
		int made0 = 0;
		for (int ka : order) {
			if (!freeT[ka]) continue;
			const Token& a = tokens[ka];
			const double gA = js::min2(G(js::orv(a.wid, 0)), 4 * U(js::orv(a.wid, 0)));
			struct NB { int k; double d; };
			std::vector<NB> nb;
			for (int k : nearTokens(a.x, a.y, gA)) {
				if (k == ka) continue;
				const double d = js::hypot(tokens[k].x - a.x, tokens[k].y - a.y);
				if (d <= gA && d >= PX) nb.push_back(NB{k, d});
			}
			js::sortBy(nb, [](const NB& p, const NB& q) { return p.d - q.d; });
			int made[3]; bool has = false;
			for (const NB& z : nb) {
				const int kb = z.k; const double dab = z.d;
				const Token& b = tokens[kb];
				if (b.pol != a.pol || js::max2(a.sig, b.sig) / js::min2(a.sig, b.sig) > 2.01) continue;
				if (js::max2(a.wid, b.wid) / js::max2(0.5, js::min2(a.wid, b.wid)) > 1.7) continue;
				const double ux = (b.x - a.x) / dab, uy = (b.y - a.y) / dab;
				int bestC = -1; double bestA = js::INF;
				const double gB = js::min2(G(js::orv(b.wid, 0)), 4 * U(js::orv(b.wid, 0)));
				for (int kc : nearTokens(b.x, b.y, gB)) {
					if (kc == ka || kc == kb) continue;
					const Token& c = tokens[kc];
					if (c.pol != a.pol || js::max2(c.sig, b.sig) / js::min2(c.sig, b.sig) > 2.01) continue;
					if (js::max2(c.wid, b.wid) / js::max2(0.5, js::min2(c.wid, b.wid)) > 1.7) continue;
					const double vx = c.x - b.x, vy = c.y - b.y, dbc = js::hypot(vx, vy);
					if (dbc > gB || dbc < 0.6 * dab || dbc > 1.6 * dab) continue;
					const double an = angBetween(ux, uy, vx / dbc, vy / dbc);
					if (an > baseTol * 0.7 || js::abs(-vx * uy + vy * ux) > js::max2(1, 0.15 * dbc)) continue;
					if (an < bestA) { bestA = an; bestC = kc; }
				}
				if (bestC >= 0) { made[0] = ka; made[1] = kb; made[2] = bestC; has = true; break; }
			}
			if (!has) continue;
			for (int k : made) freeT[k] = 0;
			auto ch = std::make_shared<Chain>();
			for (int i = 0; i < 3; i++) {
				const Token& t = tokens[made[i]];
				auto p = std::make_shared<Pt>();
				p->x = t.x; p->y = t.y; p->nx = 0; p->ny = 0; p->S = t.S; p->sig = t.sig; p->pol = t.pol; p->wid = t.wid; p->A = 0; p->c = t.c; p->tok = true; p->gap = i > 0;
				ch->pts.push_back(p);
			}
			ch->closed = false; ch->tokenLine = true;
			grow(*ch);
			live.push_back(ch);
			made0++;
		}
		return made0;
	};

	if (!o.edge && !o.coveredOnly && !o.bridgeWhite) joinDashes();
	for (int round = 0; round < 8; round++) {
		int changed = joinEnds();
		if (useTok) {
			for (const auto& ch : live) if (grow(*ch)) changed++;
			changed += seedTokenLines();
		}
		if (!changed) break;
	}
	return live;
}

} // namespace lines
