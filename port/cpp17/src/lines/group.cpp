// IDSR · port C++17 · lines.js groupStage (§5–§9: urmărire, lățimi, punți, colțuri, clasificare, dubluri), 1:1 cu JS.
// Stratul 1: primitive de cerneală (drepte, curbe), nicio interpretare muzicală.
#pragma STDC FP_CONTRACT OFF

#include <unordered_map>
#include <unordered_set>

#include "lines.hpp"

namespace lines {

namespace {

std::vector<double> widsOf(const Pts& pts) { std::vector<double> v; for (const auto& p : pts) if (p->wid > 0) v.push_back(p->wid); return v; }
std::vector<double> csOf(const Pts& pts) { std::vector<double> v; for (const auto& p : pts) if (p->c > 0) v.push_back(p->c); return v; }
double angleOf(double x1, double y1, double x2, double y2) { return js::mod(js::mod(js::atan2(-(y2 - y1), x2 - x1) / DEG, 180) + 180, 180); }
Pts slice(const Pts& a, long s, long e) { // a.slice(s, e) cu s, e în [0, n]
	const long n = (long)a.size();
	if (s < 0) s = std::max(0L, n + s); if (e < 0) e = std::max(0L, n + e);
	s = std::min(s, n); e = std::min(e, n);
	return e > s ? Pts(a.begin() + s, a.begin() + e) : Pts();
}
Pts concat3(const Pts& a, const Pts& b, const Pts& c) { Pts r(a); r.insert(r.end(), b.begin(), b.end()); r.insert(r.end(), c.begin(), c.end()); return r; }
Pts reversed(const Pts& a) { Pts r(a); std::reverse(r.begin(), r.end()); return r; }

struct Item { Pts pts; bool closed = false, gapClose = false; };
struct RS { bool ok = false; Pts out; std::vector<Pts> detached; bool hasDetached = false; };

} // namespace

GroupRes groupStage(const F32& gray, int w, int h, Det& det, const Opts& o) {
	PointsP& P = det.P; GridG& G = det.G;
	const bool edge = false; // (mode 'lines': calea DEFAULTS)
	auto bil = [&](double x, double y) { return bilinear(gray, w, h, x, y); };
	auto bgAt = [&](const Pt& p) -> double {
		if (edge) return 1;
		const double nx = js::orv(p.nx, 0), ny = js::orv(p.ny, 1);
		const double hw = 0.5 * js::orv(p.wid, 1), gap = js::max2(2 * PX, 0.4 * js::orv(p.wid, 1));
		double vals[4]; int nv = 0;
		for (double d : {hw + gap, hw + 2 * gap}) { vals[nv++] = bil(p.x + d * nx, p.y + d * ny); vals[nv++] = bil(p.x - d * nx, p.y - d * ny); }
		double r = p.pol >= 0 ? -js::INF : js::INF;
		for (int k = 0; k < nv; k++) r = p.pol >= 0 ? js::max2(r, vals[k]) : js::min2(r, vals[k]);
		return r;
	};
	auto bgLine = [&](const Pts& pts) -> double {
		const size_t n = pts.size(); double vals[7];
		for (int k = 0; k < 7; k++) vals[k] = bgAt(*pts[(size_t)js::min2((double)(n - 1), js::round((k + 0.5) * n / 7))]);
		double r = pts[0]->pol >= 0 ? -js::INF : js::INF;
		for (int k = 0; k < 7; k++) r = pts[0]->pol >= 0 ? js::max2(r, vals[k]) : js::min2(r, vals[k]);
		return r;
	};
	Opts ol = o; ol.edge = edge;
	LinkRes lk = link(P, G, w, h, ol);
	const auto& chains = lk.chains;

	auto mk = [&](int i) {
		auto p = std::make_shared<Pt>();
		p->x = P.x[i]; p->y = P.y[i]; p->nx = P.nx[i]; p->ny = P.ny[i]; p->S = P.S[i]; p->sig = P.sig[i];
		p->pol = P.pol[i]; p->d = P.d[i]; p->A = P.A[i]; p->c = P.c[i]; p->v = P.v[i]; p->wid = 0; p->tok = false; p->gap = false;
		return p;
	};
	std::vector<ChainP> objs;
	for (const auto& ids : chains) { auto ch = std::make_shared<Chain>(); for (int i : ids) ch->pts.push_back(mk(i)); ch->closed = false; objs.push_back(ch); }
	for (auto& ch : objs) smoothCoarse(*ch);
	for (auto& ch : objs) {
		const size_t n = ch->pts.size();
		if (n > 8) {
			const Pt& a = *ch->pts[0]; const Pt& b = *ch->pts[n - 1]; const double sp = 2.5 * js::max({PX, a.d, b.d});
			if (js::hypot(a.x - b.x, a.y - b.y) <= sp && chainLen(ch->pts) > 6 * sp) ch->closed = true;
		}
	}

	double globalInk = 0;
	if (!edge && o.commonInk) {
		std::vector<double> cs; for (auto& ch : objs) for (auto& p : ch->pts) if (p->c > 0) cs.push_back(p->c);
		globalInk = percentile(cs, 0.95);
	}
	// referința cernelii din jur (plăci): ref = hârtie − cerneală, pap = hârtia
	const int Tc = tileOf(o, w, h, &det), tcx = (int)js::ceil((double)w / Tc), tcy = (int)js::ceil((double)h / Tc);
	F32 ref[2] = {F32((size_t)tcx * tcy), F32((size_t)tcx * tcy)}, pap[2] = {F32((size_t)tcx * tcy), F32((size_t)tcx * tcy)};
	{
		std::vector<double> buf;
		for (int j = 0; j < tcy; j++) for (int i = 0; i < tcx; i++) {
			buf.clear();
			for (int y = j * Tc; y < std::min(h, (j + 1) * Tc); y++) for (int x = i * Tc; x < std::min(w, (i + 1) * Tc); x++) buf.push_back(gray[(size_t)y * w + x]);
			const double lo = percentile(buf, 0.01), hi = percentile(buf, 0.99), p10 = percentile(buf, 0.1), p90 = percentile(buf, 0.9);
			const size_t k = (size_t)j * tcx + i;
			ref[0][k] = js::max2(0, p90 - lo);
			ref[1][k] = js::max2(0, hi - p10);
			pap[0][k] = p90; pap[1][k] = p10;
		}
	}
	auto paperAt = [&](double x, double y, double pol) -> double {
		const F32& R = pap[pol >= 0 ? 0 : 1];
		const int i0 = (int)clamp(js::toInt32(x / Tc), 0, tcx - 1), j0 = (int)clamp(js::toInt32(y / Tc), 0, tcy - 1);
		double m = pol >= 0 ? -js::INF : js::INF;
		for (int j = std::max(0, j0 - 1); j <= std::min(tcy - 1, j0 + 1); j++) for (int i = std::max(0, i0 - 1); i <= std::min(tcx - 1, i0 + 1); i++) m = pol >= 0 ? js::max2(m, R[(size_t)j * tcx + i]) : js::min2(m, R[(size_t)j * tcx + i]);
		return m;
	};
	auto inkRef = [&](double x, double y, double pol) -> double {
		const F32& R = ref[pol >= 0 ? 0 : 1];
		const int i0 = (int)clamp(js::toInt32(x / Tc), 0, tcx - 1), j0 = (int)clamp(js::toInt32(y / Tc), 0, tcy - 1);
		double m = 0;
		for (int j = std::max(0, j0 - 1); j <= std::min(tcy - 1, j0 + 1); j++) for (int i = std::max(0, i0 - 1); i <= std::min(tcx - 1, i0 + 1); i++) if (R[(size_t)j * tcx + i] > m) m = R[(size_t)j * tcx + i];
		return m;
	};
	auto setWidths = [&](Chain& ch) {
		if (edge) return;
		Pts pc; for (const auto& p : ch.pts) if (p->c > 0) pc.push_back(p);
		std::vector<double> cs; for (const auto& p : pc) cs.push_back(p->c);
		const double hOwn = js::max2(percentile(cs, 0.6), globalInk);
		double href = hOwn;
		if (o.inkRef && href > 0 && pc.size()) {
			std::vector<double> rh; for (const auto& p : pc) rh.push_back(js::sqrt(12 * js::orv(p->v, 0)) / (p->A / p->c));
			const double rho = median(rh);
			const double wt = clamp((rho - 1.1) / 0.15, 0, 1);
			if (wt > 0) {
				const size_t n = pc.size(); std::vector<double> rs;
				for (int k = 0; k < 5; k++) { const Pt& p = *pc[std::min(n - 1, (size_t)js::floor((k + 0.5) * n / 5))]; rs.push_back(inkRef(p.x, p.y, p.pol)); }
				const double cRef = median(rs);
				if (cRef > href) href += wt * (cRef - href);
			}
		}
		for (auto& p : ch.pts) if (!p->tok) { p->wid = p->c > 0 && href > 0 ? p->A / href : 0; p->widC = p->wid; }
	};
	for (auto& ch : objs) setWidths(*ch);
	if (!edge) for (auto& ch : objs) if (!ch->closed) trimHooks(*ch);
	objs = dedupe(objs, w, h);

	// golurile acoperite, capetele care o iau în lateral, capetele libere
	auto coveredGap = [&](const End& a, double bx, double by) -> bool {
		if (edge) return false;
		const Pt& pa = *a.p; const double L = js::hypot(bx - a.x, by - a.y); const int n = (int)js::max2(2, js::ceil(2 * L / PX));
		const double bl = bgAt(pa), bp = paperAt(pa.x, pa.y, pa.pol), bg = pa.pol >= 0 ? js::max2(bl, bp) : js::min2(bl, bp);
		const double cRef = pa.c > 0 ? pa.c : 0.3, mw = U(js::orv(js::orv(a.mw, pa.wid), 0)), st = L / n;
		double ink = 0, run = 0, maxRun = 0;
		for (int j = 1; j < n; j++) {
			const double I = bil(a.x + (bx - a.x) * j / n, a.y + (by - a.y) * j / n);
			const double v = pa.pol >= 0 ? bg - I : I - bg;
			ink += js::max2(0, v);
			if (v < 0.5 * cRef) { run += st; if (run > maxRun) maxRun = run; } else run = 0;
		}
		return ink / (n - 1) >= 0.5 * cRef && maxRun <= js::max2(PX, 0.5 * mw);
	};
	auto turnsAway = [&](const End& e, double ux, double uy) -> bool {
		if (edge) return false;
		const Pt& pa = *e.p; const double cRef = pa.c > 0 ? pa.c : 0.3, bg = bgAt(pa), mw = U(js::orv(e.mw, 1));
		auto inkAt = [&](double x, double y) { const double I = bil(x, y); return pa.pol >= 0 ? bg - I : I - bg; };
		int paper = 0;
		// 2c: raza și sondele laterale în lățimea proprie a capătului (mw = U(·) ≥ PX), nu în px absoluți; PX rămâne pasul
		const double rMax = 3 * mw, st = 0.5 * PX;
		for (double r = PX; r <= rMax + 1e-9; r += st) {
			const double x = e.x + ux * r, y = e.y + uy * r, on = inkAt(x, y);
			double off = 0;
			for (double q : {1.5 * mw, 2 * mw}) off = js::max({off, inkAt(x - uy * q, y + ux * q), inkAt(x + uy * q, y - ux * q)});
			if (on < 0.5 * cRef && off >= 0.5 * cRef) return true;
			if (on < 0.5 * cRef && off < 0.35 * cRef) { if (++paper >= 2) return false; } else paper = 0;
		}
		return false;
	};
	auto freeEnd = [&](const End& e) -> bool {
		if (edge) return true;
		const Pt& pa = *e.p; const double cRef = pa.c > 0 ? pa.c : 0.3, bl = bgAt(pa), bp = paperAt(pa.x, pa.y, pa.pol);
		const double bg = pa.pol >= 0 ? js::max2(bl, bp) : js::min2(bl, bp), mw = U(js::orv(js::orv(e.mw, pa.wid), 0));
		auto inkAt = [&](double x, double y) { const double I = bil(x, y); return (pa.pol >= 0 ? bg - I : I - bg) >= 0.5 * cRef; };
		double t0 = 0;
		// 2c: căutarea capului real de cerneală și inelul de sondare în lățimea proprie (mw), nu în px absoluți
		for (double t = 0; t <= 3.5 * mw; t += 0.25 * PX) { if (!inkAt(e.x + e.dx * t, e.y + e.dy * t)) break; t0 = t; }
		const double cx = e.x + e.dx * t0, cy = e.y + e.dy * t0;
		for (double r : {1.5 * mw, 2.5 * mw}) for (int k = -5; k <= 5; k++) {
			const double t = k * 15 * DEG, ux = e.dx * js::cos(t) - e.dy * js::sin(t), uy = e.dx * js::sin(t) + e.dy * js::cos(t);
			if (inkAt(cx + ux * (r + 0.5 * mw * js::abs(js::sin(t))), cy + uy * (r + 0.5 * mw * js::abs(js::sin(t))))) return false;
		}
		return true;
	};
	Opts tolGapOpts = o; tolGapOpts.edge = edge; tolGapOpts.covered = coveredGap; tolGapOpts.turnsAway = turnsAway; tolGapOpts.freeEnd = freeEnd;
	{
		Opts ob = tolGapOpts; ob.dotted = false; ob.coveredOnly = true;
		objs = bridge(objs, {}, ob);
	}
	// lanțuri minuscule → tokeni (puncte pentru liniile punctate)
	std::vector<Token> tokens;
	{
		std::vector<ChainP> keep;
		for (const auto& chp : objs) {
			const Chain& ch = *chp;
			const double L = chainLen(ch.pts);
			const double tw = median(widsOf(ch.pts));
			bool directional = false;
			if (ch.pts.size() >= 3 && L >= js::max2(1.8 * PX, 0.7 * tw)) {
				const Pt& a = *ch.pts[0]; const Pt& b = *ch.pts.back(); const double dl = js::orv(js::hypot(b.x - a.x, b.y - a.y), 1);
				const double ux = (b.x - a.x) / dl, uy = (b.y - a.y) / dl;
				double acc = 0; for (const auto& p : ch.pts) acc = acc + js::abs(-p->ny * ux + p->nx * uy);
				const double agree = acc / ch.pts.size();
				directional = agree >= js::cos(25 * DEG);
			}
			double size = tw, x = 0, y = 0; Blob m;
			if (!edge) {
				for (const auto& p : ch.pts) { x += p->x; y += p->y; } x /= ch.pts.size(); y /= ch.pts.size();
				std::vector<double> ac; for (const auto& p : ch.pts) if (p->c > 0) ac.push_back(p->A / p->c);
				const double twA = median(ac);
				if (L < js::max2(4 * PX, 3 * U(js::max2(tw, twA)))) {
					m = measureBlob(gray, w, h, x, y, js::max2(PX, 0.5 * js::max2(tw, L)), (int)ch.pts[0]->pol);
					if (m.ok && m.c > 0) size = js::max2(tw, 2 * js::sqrt(m.A / (js::PI * m.c)));
				}
			}
			const bool round = m.ok && m.elong < 1.6 && size > 1.5 * U(tw);
			if (!edge && L < js::max2(2 * PX, size + PX) && (!directional || round)) {
				if (o.dotted) {
					const Pt* p0 = ch.pts[0].get(); for (const auto& b : ch.pts) if (b->S > p0->S) p0 = b.get();
					if (m.ok && js::hypot(m.x - x, m.y - y) <= js::max2(1.5 * PX, 0.5 * size)) { x = m.x; y = m.y; }
					Token t; t.x = x; t.y = y; t.S = p0->S; t.sig = p0->sig; t.pol = p0->pol; t.c = p0->c; t.wid = js::max2(size, L);
					tokens.push_back(t);
				}
			} else keep.push_back(chp);
		}
		objs = keep;
	}
	std::vector<uint8_t> claim((size_t)w * h, 0);
	for (const auto& ch : objs) for (const auto& p : ch->pts) { const double px = js::round(p->x), py = js::round(p->y); if (px >= 0 && py >= 0 && px < w && py < h) claim[(size_t)(py * w + px)] = 1; }
	if (!edge && o.dotted) {
		for (int i = 0; i < P.n; i++) {
			if (P.kind[i] != 1 || !isAlive(P, G, i) || P.S[i] < js::max2(o.thrHigh, o.noiseHigh * P.nz[i])) continue;
			Token t; t.x = P.x[i]; t.y = P.y[i]; t.S = P.S[i]; t.sig = P.sig[i]; t.pol = P.pol[i]; t.c = P.c[i];
			t.wid = 2 * js::sqrt((double)P.A[i] / js::PI / js::max2(0.05, P.c[i]));
			tokens.push_back(t);
		}
	}
	{
		auto isolated = [&](const Token& t) {
			const double R = 0.5 * U(js::orv(t.wid, 1)) + 1.5 * PX; const int n = 24; std::vector<double> vals;
			for (double rr = R; rr <= R + PX + 0.01; rr += PX) for (int k = 0; k < n; k++) {
				const double a = 2 * js::PI * k / n;
				vals.push_back(bil(t.x + rr * js::cos(a), t.y + rr * js::sin(a)));
			}
			const double paper = t.pol >= 0 ? js::maxOf(vals) : js::minOf(vals), c = js::max2(0.05, js::orv(t.c, 0.2));
			size_t inked = 0; for (double I : vals) if ((t.pol >= 0 ? paper - I : I - paper) > 0.4 * c) inked++;
			return (double)inked <= 0.12 * vals.size();
		};
		for (long k = (long)tokens.size() - 1; k >= 0; k--) if (!isolated(tokens[k])) tokens.erase(tokens.begin() + k);
	}
	for (long k = (long)tokens.size() - 1; k >= 0; k--) {
		const Token& t = tokens[k];
		if (nearClaim(claim, w, h, t.x, t.y, js::max2(2 * PX, 0.75 * js::orv(t.wid, 1) + PX))) tokens.erase(tokens.begin() + k);
	}
	if (tokens.size() > 1) {
		js::sortBy(tokens, [](const Token& a, const Token& b) { return b.S - a.S; });
		std::vector<double> tw; for (const auto& t : tokens) tw.push_back(js::orv(t.wid, 0));
		const double cell = js::max2(8 * PX, js::ceil(js::maxOf(tw)));
		std::vector<Token> kept; std::unordered_map<int64_t, std::vector<size_t>> grid;
		for (const Token& t : tokens) {
			const double gxa = js::floor(t.x / cell), gya = js::floor(t.y / cell);
			bool clash = false;
			for (double yy = gya - 1; yy <= gya + 1 && !clash; yy++) for (double xx = gxa - 1; xx <= gxa + 1 && !clash; xx++) {
				auto f = grid.find(js::key2(xx, yy)); if (f == grid.end()) continue;
				for (size_t ui : f->second) {
					const Token& u = kept[ui];
					if (js::hypot(u.x - t.x, u.y - t.y) < js::max2(2.5 * PX, 1.0 * js::max2(js::orv(u.wid, 1), js::orv(t.wid, 1)))) { clash = true; break; }
				}
			}
			if (clash) continue;
			kept.push_back(t);
			grid[js::key2(gxa, gya)].push_back(kept.size() - 1);
		}
		tokens = kept;
	}
	objs = bridge(objs, tokens, tolGapOpts);

	// un gol peste care trece cerneală e doar acoperit
	for (const auto& ch : objs) {
		Pts& pts = ch->pts; const std::vector<double> cs = csOf(pts);
		const double cRef = cs.size() ? median(cs) : 0.3;
		for (size_t i = 1; i < pts.size(); i++) {
			if (!pts[i]->gap) continue;
			const Pt& a = *pts[i - 1]; const Pt& b = *pts[i]; const double L = js::hypot(b.x - a.x, b.y - a.y); const int n = (int)js::max2(2, js::ceil(2 * L / PX));
			double ink = 0; int k = 0;
			for (int j = 1; j < n; j++) {
				const double t = (double)j / n, I = bil(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
				const int pol = a.pol >= 0 ? 1 : -1;
				ink += pol > 0 ? js::max2(0, bgAt(a) - I) : js::max2(0, I - bgAt(a)); k++;
			}
			if (k && ink / k >= 0.6 * cRef) { auto q = copyGap(pts[i], false); q->covered = true; pts[i] = q; }
		}
	}

	// despicare la colțuri
	auto splitChain = [&](const Item& ch) -> std::vector<Pts> {
		const Pts& pts = ch.pts;
		const std::vector<double> wids = widsOf(pts);
		const double thick = wids.size() ? median(wids) : 0;
		const double spacing = chainLen(pts) / js::max2(1, (double)pts.size() - 1);
		const double W = js::max({3 * PX, 2.5 * thick, 3 * spacing});
		std::vector<Pts> pieces{pts};
		if (o.cornerAngle > 0 && !ch.closed) pieces = splitCorners(pts, W, o.cornerAngle * DEG);
		else if (o.cornerAngle > 0 && ch.closed) {
			Pts loop = pts; loop.push_back(copyGap(pts[0], ch.gapClose));
			std::vector<Pts> parts = splitCorners(loop, W, o.cornerAngle * DEG);
			if (parts.size() > 1) {
				Pts firstP = parts.front(); parts.erase(parts.begin());
				Pts lastP = parts.back(); parts.pop_back();
				lastP.insert(lastP.end(), firstP.begin() + 1, firstP.end());
				parts.push_back(lastP);
				pieces = parts;
			}
		}
		auto tolOf = [&](const Pts& p) { return tolS(o, chainLen(p), thick); };
		if (o.cornerAngle > 0 && !ch.closed) {
			std::vector<Pts> out;
			for (const Pts& piece : pieces) {
				const size_t n = piece.size(); const Fit f = fitLine(piece);
				if (n < 10 || f.maxDev <= tolOf(piece)) { out.push_back(piece); continue; }
				const Pt& a = *piece[0]; const Pt& b = *piece[n - 1]; const double cl = js::orv(js::hypot(b.x - a.x, b.y - a.y), 1);
				long k = -1; double md = 0;
				for (size_t i = 1; i + 1 < n; i++) {
					const double dv = js::abs(-(piece[i]->x - a.x) * (b.y - a.y) + (piece[i]->y - a.y) * (b.x - a.x)) / cl;
					if (dv > md) { md = dv; k = (long)i; }
				}
				if (k < 0) { out.push_back(piece); continue; } // (în JS: excepție — o bucată cu toate punctele pe coardă; nu apare)
				Pts A = slice(piece, 0, k + 1), B{copyGap(piece[k], false)}; B.insert(B.end(), piece.begin() + k + 1, piece.end());
				const Fit fa = fitLine(A), fb = fitLine(B);
				const double ang = js::acos(js::min2(1, js::abs(fa.ux * fb.ux + fa.uy * fb.uy))) / DEG;
				if (k > 0 && chainLen(A) >= 4 * W && chainLen(B) >= 4 * W && fa.maxDev <= tolOf(A) && fb.maxDev <= tolOf(B) && ang >= 0.8 * o.cornerAngle) { out.push_back(A); out.push_back(B); }
				else out.push_back(piece);
			}
			pieces = out;
		}
		if (o.cornerAngle > 0 && !ch.closed) {
			auto isStraight = [&](const Pts& p) { return p.size() >= 3 && fitLine(p).maxDev <= tolOf(p); };
			auto isClean = [&](const Pts& p) { return p.size() >= 3 && fitLine(p).maxDev <= js::max2(0.5 * PX, 0.5 * tolOf(p)); };
			auto longestRun = [&](const Pts& piece) -> long {
				long lo = 2, hi = (long)piece.size();
				if (!isClean(slice(piece, 0, 3))) return 0;
				while (hi - lo > 1) { const long m = (lo + hi) >> 1; if (isClean(slice(piece, 0, m))) lo = m; else hi = m; }
				return lo;
			};
			std::vector<Pts> out = pieces;
			for (int round = 0; round < 2; round++) {
				std::vector<Pts> next;
				for (const Pts& piece : out) {
					const long n = (long)piece.size(); const double L = chainLen(piece);
					if (n < 8 || isStraight(piece)) { next.push_back(piece); continue; }
					const long kp = longestRun(piece), ks = longestRun(reversed(piece));
					const double lp = kp ? chainLen(slice(piece, 0, kp)) : 0, ls = ks ? chainLen(slice(piece, n - ks, n)) : 0;
					const double need = js::max2(minLen(o, thick), 0.4 * L);
					if (js::max2(lp, ls) < need) { next.push_back(piece); continue; }
					if (lp >= ls) {
						next.push_back(slice(piece, 0, kp));
						Pts B{copyGap(piece[kp - 1], false)}; B.insert(B.end(), piece.begin() + kp, piece.end()); next.push_back(B);
					} else {
						next.push_back(slice(piece, 0, n - ks + 1));
						Pts B{copyGap(piece[n - ks], false)}; B.insert(B.end(), piece.begin() + (n - ks + 1), piece.end()); next.push_back(B);
					}
				}
				out = next;
			}
			pieces.clear(); for (auto& p : out) if (p.size() >= 2) pieces.push_back(p);
		}
		return pieces;
	};
	auto splitAll = [&](const std::vector<Item>& list) {
		std::vector<Item> out;
		for (const Item& ch : list) {
			if (ch.pts.size() < 2) continue;
			const std::vector<Pts> pieces = splitChain(ch);
			if (pieces.size() == 1) out.push_back(Item{pieces[0], ch.closed, ch.gapClose});
			else for (const auto& q : pieces) out.push_back(Item{q, false, false});
		}
		return out;
	};
	std::vector<Item> items;
	{
		std::vector<Item> l; for (const auto& ch : objs) l.push_back(Item{ch->pts, ch->closed, ch->gapClose});
		items = splitAll(l);
	}
	if (o.cornerAngle > 0 && o.gapRatio > 0 && items.size() > objs.size()) {
		std::vector<ChainP> bc; for (const auto& it : items) { auto c = std::make_shared<Chain>(); c->pts = it.pts; c->closed = it.closed; c->gapClose = it.gapClose; bc.push_back(c); }
		Opts ob = tolGapOpts; ob.dotted = false;
		const std::vector<ChainP> br = bridge(bc, {}, ob);
		std::vector<Item> l; for (const auto& ch : br) l.push_back(Item{ch->pts, ch->closed, ch->gapClose});
		items = splitAll(l);
	}

	auto extendEnd = [&](double x, double y, double ux, double uy, double wid, double cRef, double pol, double bgRef) -> double {
		if (edge || !(cRef > 0)) return 0;
		// 2c: capul rotund (½·U(w)) plus 1.5 lățimi proprii — plafonul crește cu trăsătura, nu e fixat în px
		const double maxE = 2 * U(wid), half = js::max2(0.25 * PX, 0.25 * wid);
		auto inkAt = [&](double t) {
			double v = 0; int n = 0;
			for (double q = -half; q <= half + 1e-9; q += js::max2(0.25, half)) {
				const double I = bil(x + ux * t - uy * q, y + uy * t + ux * q);
				v += pol >= 0 ? bgRef - I : I - bgRef; n++;
			}
			return v / n;
		};
		double prev = inkAt(0);
		for (double t = 0.25; t <= maxE + 1e-9; t += 0.25) {
			const double v = inkAt(t);
			if (v < 0.5 * cRef) {
				const double f = prev > v ? (prev - 0.5 * cRef) / (prev - v) : 1;
				return js::max2(0, t - 0.25 + 0.25 * f);
			}
			prev = v;
		}
		return maxE;
	};

	auto robustStraight = [&](const Pts& piece, double thick) -> RS {
		RS R;
		const size_t n = piece.size(); if (n < 6) return R;
		const std::vector<double> sArc = arcLengths(piece); const double L = sArc[n - 1], ut = U(thick);
		if (L < 4 * ut) return R;
		const double tol = tolS(o, L, thick);
		const double snapTol = js::max2(0.6 * PX, 0.3 * thick), maxTrim = js::max2(3 * PX, 1.5 * thick + 2 * PX), maxRun = 8 * ut;
		Pts inl; for (size_t k = 0; k < n; k++) if (sArc[k] >= 0.2 * L && sArc[k] <= 0.8 * L) inl.push_back(piece[k]);
		if (inl.size() < 3) return R;
		double mx = 0, my = 0; Fit f;
		for (int it = 0; it < 3; it++) {
			f = fitLine(inl);
			mx = 0; for (const auto& p : inl) mx = mx + p->x; mx /= inl.size();
			my = 0; for (const auto& p : inl) my = my + p->y; my /= inl.size();
			Pts nxt; for (const auto& p : piece) if (js::abs(-(p->x - mx) * f.uy + (p->y - my) * f.ux) <= snapTol) nxt.push_back(p);
			if (nxt.size() < 3) return R;
			inl = nxt;
		}
		if (fitLine(inl).maxDev > tol) return R;
		std::vector<double> res(n); for (size_t k = 0; k < n; k++) res[k] = js::abs(-(piece[k]->x - mx) * f.uy + (piece[k]->y - my) * f.ux);
		long a = 0, b = (long)n - 1;
		while (a < b && res[a] > snapTol) a++;
		while (b > a && res[b] > snapTol) b--;
		std::vector<Pts> endHooks; const double bigDev = js::max2(1.5 * PX, 0.75 * thick);
		auto hookCopy = [](const Pts& s) { Pts r; for (size_t i = 0; i < s.size(); i++) r.push_back(copyGap(s[i], i == 0 ? false : s[i]->gap)); return r; };
		if (a > 0 && sArc[a] > maxTrim) {
			if (!(res[0] > bigDev && sArc[a] >= 4 * ut && sArc[b] - sArc[a] >= 0.6 * L)) return R;
			endHooks.push_back(hookCopy(slice(piece, 0, a + 1)));
		}
		if (b < (long)n - 1 && L - sArc[b] > maxTrim) {
			if (!(res[n - 1] > bigDev && L - sArc[b] >= 4 * ut && sArc[b] - sArc[a] >= 0.6 * L)) return R;
			endHooks.push_back(hookCopy(slice(piece, b, (long)n)));
		}
		if (b - a < 2) return R;
		const std::vector<double> cs0 = csOf(piece); const double cR0 = cs0.size() ? median(cs0) : 0;
		const double bg0 = cR0 > 0 ? bgLine(piece) : 0, pol0 = piece[0]->pol;
		auto paperUnder = [&](const Pt& pa, const Pt& pb) -> bool {
			if (edge || !(cR0 > 0)) return false;
			const double ta = (pa.x - mx) * f.ux + (pa.y - my) * f.uy, tb = (pb.x - mx) * f.ux + (pb.y - my) * f.uy;
			double run = 0;
			for (double t = js::min2(ta, tb); t <= js::max2(ta, tb) + 1e-9; t += 0.5 * PX) {
				const double I = bil(mx + t * f.ux, my + t * f.uy), v = pol0 >= 0 ? bg0 - I : I - bg0;
				if (v < 0.35 * cR0) { run += 0.5 * PX; if (run >= js::max2(1.5 * PX, 0.5 * thick)) return true; } else run = 0;
			}
			return false;
		};
		Pts out; std::vector<Pts> detached;
		double outLen = 0, detLen = 0;
		for (long k = a; k <= b; k++) {
			if (res[k] <= snapTol) { out.push_back(k == a ? copyGap(piece[k], false) : piece[k]); continue; }
			long r = k; while (r < b && res[r + 1] > snapTol) r++;
			const double runLen = sArc[std::min(b, r + 1)] - sArc[std::max(a, k - 1)];
			if (paperUnder(*piece[std::max(a, k - 1)], *piece[std::min(b, r + 1)])) return R;
			if (runLen > maxRun) {
				Pts run = hookCopy(slice(piece, std::max(a, k - 1), std::min(b, r + 1) + 1));
				if (run.size() >= 3) detached.push_back(run);
				detLen += runLen;
				const PtP& pa = piece[std::max(a, k - 1)]; const PtP& pb = piece[std::min(b, r + 1)];
				const double ta = (pa->x - mx) * f.ux + (pa->y - my) * f.uy, tb = (pb->x - mx) * f.ux + (pb->y - my) * f.uy;
				const int nn = (int)js::max2(1, js::round(js::abs(tb - ta) / PX));
				for (int j = 1; j < nn; j++) {
					const double t = ta + (tb - ta) * j / nn;
					auto q = copyPt(pa); q->x = mx + t * f.ux; q->y = my + t * f.uy; q->snapped = true; q->gap = false; q->c = 0; q->A = 0;
					out.push_back(q);
				}
				k = r;
				continue;
			}
			outLen += runLen;
			for (long j = k; j <= r; j++) {
				const PtP& p = piece[j]; const double t = (p->x - mx) * f.ux + (p->y - my) * f.uy;
				auto q = copyPt(p); q->x = mx + t * f.ux; q->y = my + t * f.uy; q->snapped = true;
				out.push_back(q);
			}
			k = r;
		}
		if (outLen > 0.25 * L || detLen > 0.5 * L || out.size() < 3) return R;
		if (fitLine(out).maxDev > tol) return R;
		R.ok = true; R.out = out; R.detached = detached; R.detached.insert(R.detached.end(), endHooks.begin(), endHooks.end()); R.hasDetached = true;
		return R;
	};

	auto fadeTip = [&](const Pts& piece, int end, double thick, double cRef, double pol, double bgRef) -> Pts {
		if (edge || !(cRef > 0) || piece.size() < 3) return {};
		const size_t n = piece.size(); const PtP& E = end ? piece[n - 1] : piece[0];
		XY r{E->x, E->y}; double acc = 0;
		// 2c: direcția de referință, banda laterală (hw) și sonda de vecin (so) în lățimea proprie U(thick), nu în px;
		// cBase și pașii rămân în PX: sunt cuanta de eșantionare a rasterului, nu margini ale trăsăturii
		const double back = 3 * U(thick);
		std::vector<XY> path{XY{E->x, E->y}};
		for (size_t k = 1; k < n && acc < back; k++) { const Pt& q = end ? *piece[n - 1 - k] : *piece[k]; acc += js::hypot(q.x - r.x, q.y - r.y); r = XY{q.x, q.y}; path.push_back(r); }
		std::reverse(path.begin(), path.end());
		double dx = E->x - r.x, dy = E->y - r.y; const double dl = js::hypot(dx, dy); if (dl < 1e-6) return {};
		dx /= dl; dy /= dl;
		const double cBase = 2 * PX;
		auto chord = [&](double px, double py, XY& outv) -> bool {
			double ax = path.back().x, ay = path.back().y, s = js::hypot(px - ax, py - ay);
			for (long k = (long)path.size() - 2; k >= 0 && s < cBase; k--) { s += js::hypot(path[k].x - ax, path[k].y - ay); ax = path[k].x; ay = path[k].y; }
			const double l = js::hypot(px - ax, py - ay);
			if (l > 1e-6) { outv = XY{(px - ax) / l, (py - ay) / l}; return true; }
			return false;
		};
		auto ink = [&](double x, double y) { const double I = bil(x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
		const double hw = 0.5 * thick + 0.75 * U(thick), so = 0.5 * thick + 1.5 * U(thick), maxL = 7 * U(thick);
		double x = E->x, y = E->y; int faint = 0; bool faded = false;
		const double d0x = dx, d0y = dy;
		Pts out;
		for (double s = 0; s < maxL; s += PX) {
			bool hasBest = false; double bv = 0, bx = 0, by = 0, ba = 0, bsw = 0;
			for (double a = -10; a <= 10; a += 2.5) {
				const double ca = js::cos(a * DEG), sa = js::sin(a * DEG), ux = dx * ca - dy * sa, uy = dx * sa + dy * ca;
				double px = x + ux * PX, py = y + uy * PX;
				double sw = 0, sq = 0;
				for (double q = -hw; q <= hw + 1e-9; q += 0.25 * PX) { const double v = js::max2(0, ink(px - uy * q, py + ux * q)); sw += v; sq += v * q; }
				if (sw > 0) { const double off = clamp(sq / sw, -0.5 * PX, 0.5 * PX); px -= uy * off; py += ux * off; }
				const double v = ink(px, py);
				if (!hasBest || v > bv + 1e-6 || (js::abs(v - bv) <= 1e-6 && js::abs(a) < js::abs(ba))) { hasBest = true; bv = v; bx = px; by = py; ba = a; bsw = sw; }
			}
			if (!hasBest || bv < 0.3 * cRef) { faded = true; break; }
			const double ux = bx - x, uy = by - y, ul = js::orv(js::hypot(ux, uy), 1), nx = -uy / ul, ny = ux / ul;
			if (js::max2(ink(bx + nx * so, by + ny * so), ink(bx - nx * so, by - ny * so)) >= 0.35 * cRef) break;
			if (bsw * 0.25 * PX > 1.3 * thick * cRef) break;
			XY c0, c1;
			if (!chord(x, y, c0)) c0 = XY{dx, dy};
			if (!chord(bx, by, c1)) c1 = XY{ux / ul, uy / ul};
			if (angBetween(c0.x, c0.y, c1.x, c1.y) > js::max2(15 * DEG, js::atan(PX / js::max2(PX, thick))) || angBetween(d0x, d0y, c1.x, c1.y) > 45 * DEG) break;
			if (bv < 0.85 * cRef) faint++;
			dx = c1.x; dy = c1.y; x = bx; y = by; path.push_back(XY{x, y});
			auto q = copyPt(E); q->x = x; q->y = y; q->gap = false; q->ext = true; q->A = 0; q->c = bv;
			out.push_back(q);
		}
		if (!faded || out.size() < 2 || faint < 0.5 * out.size()) return {};
		return out;
	};

	auto modelExtend = [&](XY end, XY u, double thick, double cRef, double pol, double bgRef, const PtP& base) -> Pts {
		if (edge || !(cRef > 0)) return {};
		const double nx = -u.y, ny = u.x, step = 0.5 * PX;
		auto ink = [&](double x, double y) { const double I = bil(x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
		const double hc = js::max2(0.35 * PX, 0.3 * thick), so = 0.5 * thick + 1.5 * PX, hw = 0.5 * thick + 0.75 * PX;
		const double maxCover = 3 * gapOf(o, thick), maxLat = js::max2(0.75 * PX, 0.4 * thick);
		double x = end.x, y = end.y, lat = 0, cover = 0, lastVis = 0; int white = 0, visRun = 0; bool wasCovered = false;
		struct Tr { double t, x, y; bool vis; };
		std::vector<Tr> trail; const double tEnd = js::hypot(w, h);
		for (double t = step; t < tEnd; t += step) {
			x += u.x * step; y += u.y * step;
			if (x < 0 || y < 0 || x > w - 1 || y > h - 1) break;
			double c = 0; int k = 0;
			for (double q = -hc; q <= hc + 1e-9; q += 0.25 * PX) { c += ink(x + nx * q, y + ny * q); k++; }
			c /= k;
			if (c < 0.5 * cRef) { if (++white >= 2) break; continue; }
			white = 0;
			const double sL = 0.5 * (ink(x - nx * so, y - ny * so) + ink(x - nx * (so + 0.5 * PX), y - ny * (so + 0.5 * PX)));
			const double sR = 0.5 * (ink(x + nx * so, y + ny * so) + ink(x + nx * (so + 0.5 * PX), y + ny * (so + 0.5 * PX)));
			const bool visible = js::max2(sL, sR) < 0.35 * cRef;
			if (visible && thick >= 3 * PX) {
				const double e = 0.5 * thick - 0.5 * PX;
				if (js::max2(ink(x + nx * e, y + ny * e), ink(x - nx * e, y - ny * e)) < 0.35 * cRef) break;
			}
			if (visible) {
				double sw = 0, sq = 0;
				for (double q = -hw; q <= hw + 1e-9; q += 0.25 * PX) { const double v = js::max2(0, ink(x + nx * q, y + ny * q)); sw += v; sq += v * q; }
				if (sw > 0) {
					double d = clamp(sq / sw, -0.25 * PX, 0.25 * PX);
					d = clamp(lat + d, -maxLat, maxLat) - lat;
					x += nx * d; y += ny * d; lat += d;
				}
				cover = 0; visRun++;
				if (!wasCovered || visRun * step >= js::max2(2 * PX, thick)) { lastVis = t; wasCovered = false; }
			} else { visRun = 0; wasCovered = true; if ((cover += step) > maxCover) break; }
			trail.push_back(Tr{t, x, y, visible});
		}
		Pts pts;
		double nextT = PX;
		for (const Tr& q : trail) {
			if (q.t > lastVis + 1e-9) break;
			if (q.t + 1e-9 < nextT && q.t != lastVis) continue;
			nextT = q.t + PX;
			auto p = copyPt(base); p->x = q.x; p->y = q.y; p->gap = false; p->ext = true; p->A = 0; p->c = q.vis ? cRef : 0;
			pts.push_back(p);
		}
		return pts;
	};

	auto oneSided = [&](const Pts& pts, long a, long b, const Fit& f, double wThin) -> bool {
		const std::vector<double> cs = csOf(pts); const double cRef = cs.size() ? median(cs) : 0;
		if (!(cRef > 0)) return false;
		const double pol = pts[0]->pol, bg = bgLine(pts), nx = -f.uy, ny = f.ux;
		auto ink = [&](double x, double y) { const double I = bil(x, y); return (pol >= 0 ? bg - I : I - bg) >= 0.5 * cRef; };
		int A = 0, B = 0, n = 0;
		for (long k = std::min(a, b); k <= std::max(a, b); k++) {
			const double t = (pts[k]->x - f.x1) * f.ux + (pts[k]->y - f.y1) * f.uy; const XY p{f.x1 + t * f.ux, f.y1 + t * f.uy}; n++;
			bool sa = false, sb = false;
			for (double d : {wThin / 2 + 1.2 * PX, wThin / 2 + 2.2 * PX}) { if (ink(p.x + nx * d, p.y + ny * d)) sa = true; if (ink(p.x - nx * d, p.y - ny * d)) sb = true; }
			if (sa) A++; if (sb) B++;
		}
		return n >= 3 && js::max2(A, B) >= 0.7 * n && js::min2(A, B) <= 0.25 * n;
	};
	auto splitByWidth = [&](const Pts& pts) -> std::vector<Pts> {
		const long n = (long)pts.size();
		if (n < 8) return {pts};
		std::vector<XY> xy; for (const auto& p : pts) xy.push_back(XY{p->x, p->y});
		const std::vector<double> s = arcLengths(xy);
		std::vector<double> wd; for (const auto& p : pts) wd.push_back(js::orv(p->wid, 0));
		auto W_ = [&](long i) { return i >= 0 && i < n ? wd[i] : js::NaN; }; // (în afara tabloului: undefined)
		for (long i = 0; i < n; i++) if (!(wd[i] > 0)) { long j = 1; while (j < n && !(W_(i - j) > 0) && !(W_(i + j) > 0)) j++; wd[i] = W_(i - j) > 0 ? W_(i - j) : js::orv(W_(i + j), 0); }
		auto win = [&](long i, double a, double b) { std::vector<double> v; for (long j = 0; j < n; j++) if (s[j] - s[i] >= a && s[j] - s[i] <= b) v.push_back(wd[j]); return v.size() ? median(v) : 0; };
		std::vector<double> ws(n); for (long i = 0; i < n; i++) { const double r = js::max2(2 * PX, 1.5 * wd[i]); ws[i] = win(i, -r, r); }
		const double wLo = percentile(ws, 0.15), wHi = js::maxOf(ws);
		if (!(wLo > 0) || wHi < 1.6 * wLo) return {pts};
		const double T = js::sqrt(wLo * wHi), minRun = js::max2(3 * PX, 1.2 * T + 2 * PX);
		std::vector<int> lab(n); for (long i = 0; i < n; i++) lab[i] = ws[i] >= T ? 1 : 0;
		for (int pass = 0; pass < 3; pass++) {
			long i = 0;
			while (i < n) {
				long j = i; while (j + 1 < n && lab[j + 1] == lab[i]) j++;
				if (s[j] - s[i] < minRun && (i > 0 || j < n - 1)) for (long k = i; k <= j; k++) lab[k] = 1 - lab[k];
				i = j + 1;
			}
		}
		std::vector<std::pair<long, long>> runs;
		for (long i = 0; i < n;) { long j = i; while (j + 1 < n && lab[j + 1] == lab[i]) j++; runs.emplace_back(i, j); i = j + 1; }
		if (runs.size() < 2) return {pts};
		auto fitOf = [&](long a, long b, Fit& f) { f = fitLine(slice(pts, a, b + 1)); return f.maxDev <= tolS(o, s[b] - s[a], wLo) + 0.1 * wHi; };
		std::vector<Pts> out;
		long start = runs[0].first;
		for (size_t r = 1; r < runs.size(); r++) {
			const double near = js::max2(3 * PX, 4 * U(wLo)); const long cut = runs[r].first; const double before = win(cut, -near, -PX), after = win(cut, PX, near);
			const bool sharp = js::max2(before, after) >= 1.45 * js::min2(before, after);
			auto longEnough = [&](long a, long b, bool thick) {
				return s[b] - s[a] >= (thick ? js::max2(minLen(o, 0), 1.5 * wHi)
					: js::max({minLen(o, wLo), 6 * U(wLo), 2.5 * win((long)js::round((a + b) / 2.0), -2 * U(wLo), 2 * U(wLo))}));
			};
			Fit fa, fb;
			bool okA = sharp && longEnough(start, cut - 1, lab[cut - 1] == 1) && longEnough(cut, runs[r].second, lab[cut] == 1) && fitOf(start, cut - 1, fa);
			const bool okB = okA && fitOf(cut, runs[r].second, fb);
			if (okA && okB) {
				const long ta = lab[cut] == 1 ? cut : start, tb = lab[cut] == 1 ? runs[r].second : cut - 1;
				if (js::abs(s[tb] - s[ta]) < 4 * wHi && !oneSided(pts, ta, tb, lab[cut] == 1 ? fa : fb, wLo)) okA = false;
			}
			if (okA && okB && js::abs(fa.ux * fb.uy - fa.uy * fb.ux) <= js::sin(20 * DEG)) { out.push_back(slice(pts, start, cut)); start = cut; }
		}
		out.push_back(slice(pts, start, n));
		std::vector<Pts> res;
		for (auto& q : out) if (q.size() >= 2) { if (q[0]->gap) q[0] = copyGap(q[0], false); res.push_back(q); }
		return res;
	};

	// clasificare
	std::vector<LineP> lns;
	for (size_t ii = 0; ii < items.size(); ii++) {
		const Item ch = items[ii]; // (copie: items crește în buclă, ca for…of în JS)
		const std::vector<Pts> pieces = edge || ch.closed ? std::vector<Pts>{ch.pts} : splitByWidth(ch.pts);
		for (Pts piece : pieces) {
			Pts raw0 = piece;
			double L = chainLen(piece);
			Pts pwP; for (const auto& p : piece) if (p->wid > 0) pwP.push_back(p);
			std::vector<double> pw; for (const auto& p : pwP) pw.push_back(p->wid);
			double thick = pw.size() ? median(pw) : 0;
			Fit fit = fitLine(piece);
			const bool isClosed = pieces.size() == 1 && ch.closed;
			bool straight = !isClosed && fit.maxDev <= tolS(o, L, thick);
			if (!isClosed && !edge) {
				const RS rs = robustStraight(piece, thick);
				if (rs.ok) {
					for (const auto& d : rs.detached) items.push_back(Item{d, false, false});
					piece = rs.out; straight = true; fit = fitLine(piece); L = chainLen(piece); raw0 = rs.out;
					if (rs.detached.size()) {
						pwP.clear(); for (const auto& p : piece) if (p->wid > 0 && !p->snapped) pwP.push_back(p);
						if (pwP.empty()) for (const auto& p : piece) if (p->wid > 0) pwP.push_back(p);
						pw.clear(); for (const auto& p : pwP) pw.push_back(p->wid);
						thick = pw.size() ? median(pw) : 0;
					}
				}
				size_t agreeN = 0; for (const auto& p : piece) if (js::abs(-p->ny * fit.ux + p->nx * fit.uy) >= js::cos(12 * DEG)) agreeN++;
				const bool agreeDir = piece.size() >= 4 && (double)agreeN >= js::max2((double)piece.size() - 1, js::ceil(0.85 * piece.size()));
				const bool clean = agreeDir || fit.rms <= js::max2(0.25 * PX, 0.1 * thick);
				const bool longEnough = L >= js::max2(3 * PX, 5 * U(thick)) || (clean && L >= 3 * U(thick)) || (agreeDir && L >= js::max2(3 * PX, 1.2 * thick));
				if (straight && longEnough && fit.rms <= js::max2(0.35 * PX, 0.15 * thick)) {
					const std::vector<double> cs = csOf(piece); const double cRef = cs.size() ? median(cs) : 0;
					const double bgRef = bgLine(piece), pol = piece[0]->pol;
					const double ul = js::orv(js::hypot(fit.x2 - fit.x1, fit.y2 - fit.y1), 1);
					const XY u{(fit.x2 - fit.x1) / ul, (fit.y2 - fit.y1) / ul};
					const PtP pe = piece.back(), ps = piece[0];
					auto proj = [&](const Pt& p) { const double t = (p.x - fit.x1) * u.x + (p.y - fit.y1) * u.y; return XY{fit.x1 + u.x * t, fit.y1 + u.y * t}; };
					Pts extE = modelExtend(proj(*pe), u, thick, cRef, pol, bgRef, pe);
					Pts extS = modelExtend(proj(*ps), XY{-u.x, -u.y}, thick, cRef, pol, bgRef, ps);
					if (extE.size() || extS.size()) {
						std::reverse(extS.begin(), extS.end());
						piece = concat3(extS, piece, extE);
						fit = fitLine(piece); L = chainLen(piece);
						straight = fit.maxDev <= tolS(o, L, thick);
					}
				}
			}
			if (!edge && !isClosed && thick > 0 && !o.innerDetail) {
				const std::vector<double> cs = csOf(piece); const double cRef = cs.size() ? median(cs) : 0;
				if (cRef > 0) {
					const double pol = piece[0]->pol, bgRef = bgLine(piece);
					Pts t1 = fadeTip(piece, 1, thick, cRef, pol, bgRef), t0 = fadeTip(piece, 0, thick, cRef, pol, bgRef);
					if (t1.size() || t0.size()) {
						std::reverse(t0.begin(), t0.end());
						piece = concat3(t0, piece, t1);
						fit = fitLine(piece); L = chainLen(piece);
						straight = fit.maxDev <= tolS(o, L, thick) && fit.rms <= js::max2(0.35 * PX, 0.15 * thick);
					}
				}
			}
			if (!straight && L + thick < minLen(o, thick)) continue;
			if (straight && !edge) {
				const std::vector<double> cs = csOf(piece); const double cRef = cs.size() ? median(cs) : 0;
				const double pol = piece[0]->pol, bgRef = bgLine(piece);
				const double ux = (fit.x2 - fit.x1) / js::orv(js::hypot(fit.x2 - fit.x1, fit.y2 - fit.y1), 1), uy = (fit.y2 - fit.y1) / js::orv(js::hypot(fit.x2 - fit.x1, fit.y2 - fit.y1), 1);
				const double e2 = extendEnd(fit.x2, fit.y2, ux, uy, thick, cRef, pol, bgRef), e1 = extendEnd(fit.x1, fit.y1, -ux, -uy, thick, cRef, pol, bgRef);
				fit.x1 -= ux * e1; fit.y1 -= uy * e1; fit.x2 += ux * e2; fit.y2 += uy * e2;
			}
			const double segLen = js::hypot(fit.x2 - fit.x1, fit.y2 - fit.y1);
			if (straight && segLen < minLen(o, thick)) continue;
			if (!edge && !o.innerDetail) {
				std::vector<double> sg; for (const auto& p : piece) if (p->d > 1) sg.push_back(p->sig);
				if ((double)sg.size() > 0.6 * piece.size()) {
					const double sgm = median(sg);
					if (thick > 0 && thick < 0.55 * 2 * sgm) continue;
				}
			}
			if (!edge && !o.innerDetail && thick > 0) {
				const std::vector<double> cs = csOf(piece); const double cRef = cs.size() ? median(cs) : 0;
				if (cRef > 0) {
					const double pol = piece[0]->pol, bgRef = bgLine(piece);
					auto ink = [&](double x, double y) { const double I = bil(x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
					const double so = 0.5 * thick + 1.5 * PX;
					double vis = 0; int tot = 0, onInk = 0;
					for (size_t k = 1; k < piece.size(); k++) {
						const Pt& a = *piece[k - 1]; const Pt& b = *piece[k]; const double dl = js::hypot(b.x - a.x, b.y - a.y);
						if (dl < 1e-6 || b.gap) continue;
						const double nx = -(b.y - a.y) / dl, ny = (b.x - a.x) / dl; const int n = (int)js::max2(1, js::round(dl / PX));
						for (int j = 0; j < n; j++) {
							const double x = a.x + (b.x - a.x) * (j + 0.5) / n, y = a.y + (b.y - a.y) * (j + 0.5) / n;
							tot++;
							if (ink(x, y) < 0.5 * cRef) continue;
							onInk++;
							const double sA = ink(x + nx * so, y + ny * so), sB = ink(x - nx * so, y - ny * so);
							vis += js::max2(sA, sB) < 0.35 * cRef ? 1 : js::min2(sA, sB) < 0.35 * cRef ? 0.5 : 0;
						}
					}
					if (tot > 0 && vis < 0.3 * tot) continue;
					size_t nc = 0; for (const auto& p : piece) if (p->d > 1) nc++;
					if (tot > 0 && onInk < 0.7 * tot && (double)nc > 0.6 * piece.size()) continue;
				}
			}
			if (!edge && thick > 0 && (straight ? segLen : L + thick) < o.minAspect * thick) continue;
			if (!edge && thick >= 3 * PX && (straight ? segLen : L + thick) < 3 * thick) {
				const std::vector<double> cs = csOf(piece); const double cR = cs.size() ? median(cs) : 0;
				if (cR > 0) {
					const double pol = piece[0]->pol, bgR = bgLine(piece);
					auto inkF = [&](double x, double y) { const double I = bil(x, y); return (pol >= 0 ? bgR - I : I - bgR) / cR; };
					const double e = straight ? 0 : 0.5 * thick;
					const double sgn = js::orv(js::sign((fit.x2 - fit.x1) * fit.ux + (fit.y2 - fit.y1) * fit.uy), 1);
					const double ax = fit.x1 - sgn * fit.ux * e, ay = fit.y1 - sgn * fit.uy * e, bx = fit.x2 + sgn * fit.ux * e, by = fit.y2 + sgn * fit.uy * e;
					const double tr = taperRatio(inkF, ax, ay, bx, by, thick);
					if (tr < 0.9) continue;
				}
			}
			if (!edge && thick > 2 * PX && (straight ? segLen : L + thick) < 3.5 * thick) {
				double acc = 0; for (const auto& p : piece) acc = acc + js::abs(-p->ny * fit.ux + p->nx * fit.uy);
				const double agree = acc / piece.size();
				if (agree < js::cos(25 * DEG)) continue;
			}
			int gaps = 0; double gapLen = 0;
			for (size_t i = 1; i < piece.size(); i++) if (piece[i]->gap) { gaps++; gapLen += js::hypot(piece[i]->x - piece[i - 1]->x, piece[i]->y - piece[i - 1]->y); }
			if (isClosed && ch.gapClose) gaps++;
			auto line = std::make_shared<Line>();
			line->type = straight ? "straight" : "curve";
			line->closed = isClosed;
			line->polarity = piece[0]->pol > 0 ? "dark" : "light";
			line->length = straight ? segLen : L + (isClosed ? js::hypot(piece[0]->x - piece.back()->x, piece[0]->y - piece.back()->y) : 0);
			line->angle = angleOf(fit.x1, fit.y1, fit.x2, fit.y2);
			{ std::vector<double> tv; for (const auto& p : pwP) tv.push_back(js::orv(p->widC, p->wid)); line->thickness = pwP.size() ? median(tv) : 0; }
			line->contrast = median(csOf(piece));
			line->maxDev = fit.maxDev; line->rms = fit.rms;
			line->gaps = gaps; line->gapLength = gapLen;
			{ int nt = 0; for (const auto& p : piece) if (p->tok) nt++; line->tokens = nt; }
			line->seg = Seg{fit.x1, fit.y1, fit.x2, fit.y2};
			for (const auto& p : piece) { line->points.push_back(Pair{p->x, p->y}); line->gapFlags.push_back(p->gap ? 1 : 0); }
			if (!straight) {
				Circle c;
				if (fitCircle(piece, c) && c.r < 1e4 && c.rms <= js::max2(0.75, 0.03 * c.r)) { line->hasCircle = true; line->circle = c; }
			}
			if (!edge && !isClosed) { line->hasRaw = true; line->raw = raw0; }
			lns.push_back(line);
		}
	}
	// două bucăți scurte care se ating cap la cap și fac împreună un arc de cerc se unesc
	{
		const double EG = 8 * PX;
		struct LE { Line* L; PtP e; };
		std::unordered_map<int64_t, std::vector<LE>> endGrid;
		auto endsOf = [](const Line& Ln) { return std::array<PtP, 2>{Ln.raw[0], Ln.raw.back()}; };
		for (const auto& Ln : lns) if (Ln->hasRaw) for (const PtP& e : endsOf(*Ln)) endGrid[js::key2(js::floor(e->x / EG), js::floor(e->y / EG))].push_back(LE{Ln.get(), e});
		auto endsNear = [&](const PtP& e, double r) {
			std::vector<LE> out;
			for (double gy_ = js::floor((e->y - r) / EG); gy_ <= js::floor((e->y + r) / EG); gy_++) for (double gx_ = js::floor((e->x - r) / EG); gx_ <= js::floor((e->x + r) / EG); gx_++) {
				auto f = endGrid.find(js::key2(gx_, gy_)); if (f == endGrid.end()) continue;
				for (const LE& it : f->second) if (js::hypot(it.e->x - e->x, it.e->y - e->y) <= r) out.push_back(it);
			}
			return out;
		};
		auto dirAt = [](const Pts& pts, bool fromEnd, double dd) {
			const size_t n = pts.size(); const Pt& a = fromEnd ? *pts[n - 1] : *pts[0]; const Pt* b = &a;
			for (size_t i = 1; i < n; i++) { const Pt& q = fromEnd ? *pts[n - 1 - i] : *pts[i]; b = &q; if (js::hypot(q.x - a.x, q.y - a.y) >= dd) break; }
			const double l = js::orv(js::hypot(a.x - b->x, a.y - b->y), 1);
			return std::array<double, 2>{(a.x - b->x) / l, (a.y - b->y) / l};
		};
		auto shortPiece = [](const Line& Ln, double len) { return len >= 4 * U(Ln.thickness) && len <= 35 * U(Ln.thickness); };
		std::unordered_set<const Line*> gone; std::vector<LineP> merged;
		for (const auto& Ap : lns) {
			Line& A = *Ap;
			if (!A.hasRaw || gone.count(&A)) continue;
			const double la = chainLen(A.raw); if (!shortPiece(A, la)) continue;
			for (const PtP& ea : endsOf(A)) {
				std::vector<LE> near;
				for (const LE& it : endsNear(ea, U(A.thickness) + PX)) if (it.L != &A && !gone.count(it.L)) near.push_back(it);
				if (near.size() != 1) continue;
				Line& B = *near[0].L; const PtP eb = near[0].e;
				if (B.polarity != A.polarity) continue;
				const double lb = chainLen(B.raw); if (!shortPiece(B, lb)) continue;
				if (js::max2(A.thickness, B.thickness) > 1.6 * js::min2(A.thickness, B.thickness)) continue;
				const Pts pa = ea == A.raw.back() ? A.raw : reversed(A.raw);
				const Pts pb = eb == B.raw[0] ? B.raw : reversed(B.raw);
				const auto da = dirAt(pa, true, 3 * U(A.thickness)), db = dirAt(pb, false, 3 * U(B.thickness));
				const double turn = js::acos(clamp(da[0] * -db[0] + da[1] * -db[1], -1, 1));
				if (turn < 8 * DEG || turn > 70 * DEG) continue;
				Pts pts = pa; pts.insert(pts.end(), pb.begin() + 1, pb.end());
				const double th = median({A.thickness, B.thickness});
				Circle c; const bool hasC = fitCircle(pts, c);
				const double chord = js::hypot(pts[0]->x - pts.back()->x, pts[0]->y - pts.back()->y);
				auto angTo = [](const Line& M, const std::array<double, 2>& d) { const double ml = js::orv(js::hypot(M.seg.x2 - M.seg.x1, M.seg.y2 - M.seg.y1), 1); return js::abs((M.seg.x2 - M.seg.x1) / ml * d[1] - (M.seg.y2 - M.seg.y1) / ml * d[0]); };
				bool crossed = false;
				if (turn <= 45 * DEG) for (const auto& Mp : lns) {
					const Line& M = *Mp;
					if (&M != &A && &M != &B && M.type == "straight" && M.length >= la + lb &&
						distToSeg(ea->x, ea->y, M.seg.x1, M.seg.y1, M.seg.x2, M.seg.y2) <= M.thickness / 2 + 1.5 * PX && angTo(M, da) >= js::sin(15 * DEG) && angTo(M, db) >= js::sin(15 * DEG)) { crossed = true; break; }
				}
				if (!hasC || c.r < 0.4 * chord || c.rms > (crossed ? js::max2(PX, 0.03 * chord) : js::max2(0.3 * PX, 0.1 * th))) continue;
				const Fit f = fitLine(pts); const double Lc = chainLen(pts);
				auto m = std::make_shared<Line>();
				m->type = "curve"; m->closed = false; m->polarity = A.polarity; m->length = Lc;
				m->angle = angleOf(f.x1, f.y1, f.x2, f.y2);
				m->thickness = th; m->contrast = median({A.contrast, B.contrast}); m->maxDev = f.maxDev; m->rms = f.rms; m->gaps = 0; m->gapLength = 0; m->tokens = 0;
				m->seg = Seg{f.x1, f.y1, f.x2, f.y2};
				for (const auto& p : pts) { m->points.push_back(Pair{p->x, p->y}); m->gapFlags.push_back(0); }
				m->hasCircle = true; m->circle = c;
				merged.push_back(m);
				gone.insert(&A); gone.insert(&B);
				break;
			}
		}
		if (gone.size()) {
			std::vector<LineP> keep; for (const auto& L : lns) if (!gone.count(L.get())) keep.push_back(L);
			keep.insert(keep.end(), merged.begin(), merged.end());
			lns = keep;
		}
		for (const auto& Ln : lns) { Ln->hasRaw = false; Ln->raw.clear(); }
	}
	js::sortBy(lns, [](const LineP& a, const LineP& b) { return b->length - a->length; });
	// dubluri finale
	std::vector<LineP> keepL;
	auto distToLine = [](const Line& M, double x, double y) {
		if (M.type == "straight") return distToSeg(x, y, M.seg.x1, M.seg.y1, M.seg.x2, M.seg.y2);
		double b = js::INF; const auto& q = M.points;
		for (size_t k = 1; k < q.size(); k++) b = js::min2(b, distToSeg(x, y, q[k - 1][0], q[k - 1][1], q[k][0], q[k][1]));
		return b;
	};
	for (const auto& L : lns) {
		double b[4] = {js::INF, js::INF, -js::INF, -js::INF};
		for (const auto& p : L->points) { b[0] = js::min2(b[0], p[0]); b[1] = js::min2(b[1], p[1]); b[2] = js::max2(b[2], p[0]); b[3] = js::max2(b[3], p[1]); }
		for (int k = 0; k < 4; k++) L->bb[k] = b[k];
	}
	double thMax = 0; for (const auto& L : lns) thMax = js::max2(thMax, js::orv(L->thickness, 0));
	const double GC = 64;
	std::unordered_map<int64_t, std::vector<Line*>> bgrid;
	auto cellsOf = [&](const double* b, double pad) {
		std::vector<int64_t> out;
		for (double gy_ = js::floor((b[1] - pad) / GC); gy_ <= js::floor((b[3] + pad) / GC); gy_++)
			for (double gx_ = js::floor((b[0] - pad) / GC); gx_ <= js::floor((b[2] + pad) / GC); gx_++) out.push_back(js::key2(gx_, gy_));
		return out;
	};
	auto nearKept = [&](const double* b, double pad) {
		std::unordered_set<const Line*> seen; std::vector<Line*> out;
		for (int64_t k : cellsOf(b, pad)) { auto f = bgrid.find(k); if (f == bgrid.end()) continue; for (Line* M : f->second) if (!seen.count(M)) { seen.insert(M); out.push_back(M); } }
		std::vector<Line*> r;
		for (Line* M : out) if (M->bb[0] <= b[2] + pad && M->bb[2] >= b[0] - pad && M->bb[1] <= b[3] + pad && M->bb[3] >= b[1] - pad) r.push_back(M);
		return r;
	};
	for (const auto& Lp : lns) {
		const Line& L = *Lp;
		bool dup = false;
		const double pad = js::max2(gapOf(o, L.thickness), 0.5 * thMax + 1.5 * PX);
		const std::vector<Line*> cand = nearKept(L.bb, pad);
		if (L.type == "straight") {
			for (Line* Mp : cand) {
				const Line& M = *Mp;
				if (M.type != "straight" || M.length < L.length) continue;
				if (L.thickness > 1.5 * M.thickness + 0.5 * PX && L.length < 0.5 * M.length) continue;
				double da = js::mod(js::abs(M.angle - L.angle), 180); da = js::min2(da, 180 - da);
				if (da > 15) continue;
				const double tol = js::max2(PX, 0.5 * js::max2(M.thickness, L.thickness)) + 0.5 * PX;
				const Seg& s = M.seg;
				bool all = true; for (const auto& p : L.points) if (!(distToSeg(p[0], p[1], s.x1, s.y1, s.x2, s.y2) <= tol)) { all = false; break; }
				if (all) { dup = true; break; }
			}
		}
		if (!dup && L.length < 10 * U(L.thickness) && cand.size()) {
			const double x0 = L.bb[0], y0 = L.bb[1], x1 = L.bb[2], y1 = L.bb[3];
			std::vector<Line*> near;
			for (Line* Mp : cand) {
				const Line& M = *Mp;
				bool some = false; for (const auto& p : M.points) if (p[0] > x0 - pad && p[0] < x1 + pad && p[1] > y0 - pad && p[1] < y1 + pad) { some = true; break; }
				if (!some) continue;
				if (L.thickness > 1.5 * M.thickness + 0.5 * PX) continue;
				if (M.type != "straight" || L.type != "straight") { near.push_back(Mp); continue; }
				double da = js::mod(js::abs(M.angle - L.angle), 180); da = js::min2(da, 180 - da);
				if (da <= 25) near.push_back(Mp);
			}
			if (near.size()) {
				dup = true;
				for (const auto& p : L.points) {
					bool any = false;
					for (Line* Mp : near) if (distToLine(*Mp, p[0], p[1]) <= js::max2(PX, 0.5 * js::max2(Mp->thickness, L.thickness)) + 0.5 * PX) { any = true; break; }
					if (!any) { dup = false; break; }
				}
			}
		}
		if (!dup) {
			keepL.push_back(Lp);
			for (int64_t k : cellsOf(L.bb, 0)) bgrid[k].push_back(Lp.get());
		}
	}
	GroupRes gr; gr.lines = keepL; gr.chains = (int)chains.size(); gr.tokens = (int)tokens.size();
	return gr;
}

} // namespace lines
