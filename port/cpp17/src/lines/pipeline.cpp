// IDSR · port C++17 · lines.js: prepare, toWorking, laterStages, coverageOf, mapBack, smoothStraight, finalize, statsOf,
// detect — calea DEFAULTS (D-C3), 1:1 cu JS. Stratul 1. Graful trăsăturilor (strokeGraph, mapGraph) e în graph.cpp.
#pragma STDC FP_CONTRACT OFF

#include <chrono>
#include <unordered_set>

#include "lines.hpp"

namespace lines {

namespace {

struct ScaleInfo { std::string reason = "rezoluția originală"; bool hasThin = false; double thinnest = 0; bool budgetExceeded = false; };
struct Prep { F32 gray; int w = 0, h = 0; double f = 1, fx = 1, fy = 1; Opts o; ScaleInfo si; };

Prep prepare(const Image& image) {
	Prep P;
	Opts& o = P.o; // DEFAULTS
	o.binaryInk = image.binaryInk;
	int w = image.width, h = image.height;
	P.gray = image.hasGray ? image.gray : toGray(image.rgba, w, h);
	if (o.maxWidthAuto || !(o.maxWidth > 0)) o.maxWidth = js::max2(3 * o.minWidth, js::orv(o.maxWidthFrac, 0.2) * js::min2(w, h));
	double f = 1, fx = 1, fy = 1;
	if (o.maxPixels > 0 && (double)w * h > o.maxPixels) {
		const double fBudget = js::sqrt((double)w * h / o.maxPixels);
		bool found = false;
		const double thin = thinnestStroke(P.gray, w, h, o, found);
		P.si.hasThin = found; P.si.thinnest = thin;
		const bool thinT = found && js::truthy(thin);
		const double fFeat = thinT ? js::max2(1, thin / js::max2(PX, o.minStrokePx)) : 1;
		f = js::min2(fBudget, fFeat);
		if (f < 1.05) {
			f = 1; P.si.budgetExceeded = true;
			P.si.reason = thinT ? "rezoluția originală: cele mai subțiri trăsături au ~" + js::toFixed(thin, 1) + " px, o micșorare le-ar duce sub " + js::numToString(o.minStrokePx) + " px"
				: "rezoluția originală: grosimea trăsăturilor fine nu s-a putut măsura, deci nu se micșorează";
		} else if (image.binaryInk) {
			f = 1; P.si.budgetExceeded = true;
			P.si.reason = "rezoluția originală pentru masca binară";
		} else {
			P.si.budgetExceeded = f < fBudget;
			P.si.reason = "micșorată de " + js::toFixed(f, 2) + "× (buget " + js::toFixed(o.maxPixels / 1e6, 1) + " MP; cele mai subțiri trăsături ~" + js::toFixed(thin, 1) + " px → ~" + js::toFixed(thin / f, 1) + " px)";
		}
	}
	if (f > 1) {
		const int W = (int)js::max2(8, js::round(w / f)), H = (int)js::max2(8, js::round(h / f));
		P.gray = resampleArea(P.gray, w, h, W, H);
		fx = (double)w / W; fy = (double)h / H; f = js::sqrt(fx * fy); w = W; h = H;
	}
	P.w = w; P.h = h; P.f = f; P.fx = fx; P.fy = fy;
	return P;
}

Opts toWorking(const Opts& o, double f) {
	if (f == 1) return o;
	Opts r = o;
	r.minWidth = js::max2(0.5, o.minWidth / f); r.maxWidth = js::max2(r.minWidth, o.maxWidth / f);
	r.edgeSigma = js::max2(0.6, o.edgeSigma / f);
	return r;
}

bool coverageOf(const std::vector<LineP>& lines, const InkModel* model, double& pct) {
	if (!model) return false;
	const int W = model->W, H = model->H; const auto& m = model->m;
	std::vector<uint8_t> cov((size_t)W * H, 0);
	for (const auto& Lp : lines) {
		const Line& L = *Lp;
		const auto& p = L.points; const double r = L.thickness / 2 + 0.5;
		auto seg = [&](double ax, double ay, double bx, double by) {
			const double x0 = js::max2(0, js::floor(js::min2(ax, bx) - r)), x1 = js::min2(W - 3, js::ceil(js::max2(ax, bx) + r));
			const double y0 = js::max2(0, js::floor(js::min2(ay, by) - r)), y1 = js::min2(H - 3, js::ceil(js::max2(ay, by) + r));
			for (double y = y0; y <= y1; y++) for (double x = x0; x <= x1; x++) if (distToSeg(x, y, ax, ay, bx, by) <= r) cov[(size_t)((y + 1) * W + x + 1)] = 1;
		};
		for (size_t k = 1; k < p.size(); k++) if (!(L.gapFlags.size() && L.gapFlags[k])) seg(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]);
		if (L.closed && p.size() > 2) seg(p.back()[0], p.back()[1], p[0][0], p[0][1]);
	}
	double ink = 0, got = 0;
	for (size_t i = 0; i < (size_t)W * H; i++) if (m[i]) { ink++; if (cov[i]) got++; }
	if (!js::truthy(ink)) return false;
	pct = js::round(1000 * got / ink) / 10;
	return true;
}

void mapBack(std::vector<LineP>& lines, Graph* graph, double fx, double fy) {
	if (fx == 1 && fy == 1) return;
	const double f = js::sqrt(fx * fy);
	auto X = [&](double v) { return (v + 0.5) * fx - 0.5; };
	auto Y = [&](double v) { return (v + 0.5) * fy - 0.5; };
	for (auto& Lp : lines) {
		Line& L = *Lp;
		for (auto& p : L.points) { const double x = p[0], y = p[1]; p[0] = X(x); p[1] = Y(y); }
		L.seg = Seg{X(L.seg.x1), Y(L.seg.y1), X(L.seg.x2), Y(L.seg.y2)};
		L.thickness *= f; L.maxDev *= f; L.rms *= f; L.gapLength *= f;
		if (L.type == "straight") {
			const Seg& g = L.seg;
			L.length = js::hypot(g.x2 - g.x1, g.y2 - g.y1);
			L.angle = js::mod(js::mod(js::atan2(-(g.y2 - g.y1), g.x2 - g.x1) / DEG, 180) + 180, 180);
		} else L.length = chainLen(L.points) + (L.closed ? js::hypot(L.points[0][0] - L.points.back()[0], L.points[0][1] - L.points.back()[1]) : 0);
		if (L.hasCircle) L.circle = Circle{X(L.circle.cx), Y(L.circle.cy), L.circle.r * f, L.circle.rms * f};
	}
	if (graph) mapGraph(*graph, [&](const Pair& p) { return Pair{{X(p[0]), Y(p[1])}}; }, [&](double v) { return v * f; }, [&](double v) { return v * fx * fy; }, nullptr);
}

void smoothStraight(Line& L, double f) {
	const auto p = L.points; const size_t n = p.size();
	if (n < 3) return;
	const double ox = L.seg.x1, oy = L.seg.y1, ll = js::hypot(L.seg.x2 - ox, L.seg.y2 - oy);
	if (ll < 1e-6) return;
	const double ux = (L.seg.x2 - ox) / ll, uy = (L.seg.y2 - oy) / ll;
	std::vector<double> t(n), d(n);
	for (size_t k = 0; k < n; k++) { t[k] = (p[k][0] - ox) * ux + (p[k][1] - oy) * uy; d[k] = -(p[k][0] - ox) * uy + (p[k][1] - oy) * ux; }
	const double ut = js::max2(f * PX, js::orv(L.thickness, 0)), Wt = clamp(0.5 * js::orv(L.length, 0), 2.5 * ut, 15 * ut);
	std::vector<double> win;
	for (size_t k = 0; k < n; k++) {
		win.clear();
		for (long j = (long)k; j >= 0 && js::abs(t[j] - t[k]) <= Wt; j--) win.push_back(d[j]);
		for (size_t j = k + 1; j < n && js::abs(t[j] - t[k]) <= Wt; j++) win.push_back(d[j]);
		const double dm = median(win);
		L.points[k] = Pair{ox + t[k] * ux - dm * uy, oy + t[k] * uy + dm * ux};
	}
}

void finalize(std::vector<LineP>& lines, Graph* graph, double f) {
	auto r3 = [](double v) { return js::round(v * 1000) / 1000; };
	for (size_t i = 0; i < lines.size(); i++) {
		Line& L = *lines[i];
		L.id = (int)i + 1;
		if (L.type == "straight") smoothStraight(L, f);
		for (auto& p : L.points) { p[0] = r3(p[0]); p[1] = r3(p[1]); }
		L.seg = Seg{r3(L.seg.x1), r3(L.seg.y1), r3(L.seg.x2), r3(L.seg.y2)};
		L.length = r3(L.length); L.angle = r3(L.angle); L.thickness = r3(L.thickness); L.contrast = r3(L.contrast);
		L.maxDev = r3(L.maxDev); L.rms = r3(L.rms); L.gapLength = r3(L.gapLength);
	}
	if (graph) {
		const std::function<double(double)> R = r3;
		mapGraph(*graph, [&](const Pair& p) { return Pair{{r3(p[0]), r3(p[1])}}; }, R, R, &R);
	}
}

} // namespace

Result detect(const Image& image) {
	const auto t0 = std::chrono::steady_clock::now();
	Result R;
	Prep prep = prepare(image);
	// imaginea de lucru stă pe heap: modelul cernelii arată la ea (și o ține în viață), oricum s-ar muta rezultatul
	const auto grayP = std::make_shared<const F32>(std::move(prep.gray));
	R.gray = grayP;
	const F32& gray = *grayP; const int w = prep.w, h = prep.h; const double f = prep.f;
	Opts& o0 = prep.o;
	thresholds(o0);
	Opts o = toWorking(o0, f);
	Det det = detectStage(gray, w, h, o);
	const auto t1 = std::chrono::steady_clock::now();
	// laterStages
	Opts ol = o; ol.psf = js::orv(det.psf, 0);
	GroupRes gr = groupStage(gray, w, h, det, ol);
	std::vector<LineP> lines = gr.lines;
	InkModelP model = inkModel(gray, w, h, det.noise, det.pol, tileOf(ol, w, h, &det), 0);
	// Binary input already specifies the paper and ink sets. No resampling,
	// local rethresholding or rasterization of inferred axes may change them.
	if (image.binaryInk) {
		const int W = w + 2, H = h + 2;
		if (!model) {
			model = std::make_shared<InkModel>();
			model->gray = &gray; model->w = w; model->h = h;
			model->W = W; model->H = H;
			model->m.assign((size_t)W * H, 0);
			model->dt = F32((size_t)W * H);
			model->T = model->tx = model->ty = 1;
			model->Pm = F32(1); model->Pm[0] = 1;
		}
		auto& mask = model->m;
		for (int y = 0; y < h; ++y) for (int x = 0; x < w; ++x)
			mask[(size_t)(y + 1) * W + x + 1] = gray[(size_t)y * w + x] == 0;
		chamferDT(W, H, [&](int i) { return mask[i] != 0; }, model->dt);
	}
	if (model) model->grayKeep = grayP;
	const std::vector<LineP> extra = peelPass(gray, w, h, lines, ol, det.noise, model.get());
	lines.insert(lines.end(), extra.begin(), extra.end());
	// (P9 · 2a) axa primitivelor validate intră în mască acolo unde pragul ei a pierdut trăsăturile sub-pixel
	if (model && !image.binaryInk) inkAxes(*model, lines, ol.noiseLow * det.noise);
	const double p95 = widthP95(&det), skMaxWidth = p95 > 0 ? js::min2(ol.maxWidth, js::max2(3 * PX, 2 * p95)) : ol.maxWidth;
	Opts os = ol; os.skMaxWidth = skMaxWidth;
	SkRes sk = skeletonPass(gray, w, h, lines, os, det.noise, det.pol, model.get());
	{
		std::unordered_set<const Line*> drop(sk.drop.begin(), sk.drop.end());
		std::vector<LineP> kept; for (const auto& L : lines) if (!drop.count(L.get())) kept.push_back(L);
		kept.insert(kept.end(), sk.add.begin(), sk.add.end());
		js::sortBy(kept, [](const LineP& a, const LineP& b) { return b->length - a->length; });
		lines = kept;
	}
	double cov = 0; const bool hasCov = coverageOf(lines, model.get(), cov);
	// graful trăsăturilor (numai cerneală): scheletul brut + masele 2D + fețele, legate de primitivele de mai sus
	if (sk.hasRaw && model) { R.hasGraph = true; R.graph = strokeGraph(*model, sk.raw, lines); }
	const auto t2 = std::chrono::steady_clock::now();
	mapBack(lines, R.hasGraph ? &R.graph : nullptr, prep.fx, prep.fy);
	finalize(lines, R.hasGraph ? &R.graph : nullptr, f);
	R.lines = lines; R.chains = gr.chains; R.tokens = gr.tokens;
	R.model = model; R.hasRaw = sk.hasRaw; R.raw = sk.raw;
	R.w = w; R.h = h; R.fx = prep.fx; R.fy = prep.fy; R.f = f;
	Stats& S = R.stats;
	S.width = image.width; S.height = image.height; S.processedWidth = w; S.processedHeight = h;
	S.scale = prep.f; S.scaleX = prep.fx; S.scaleY = prep.fy; S.scaleReason = prep.si.reason;
	S.hasThinnest = prep.si.hasThin; S.thinnestStroke = prep.si.thinnest; S.budgetExceeded = prep.si.budgetExceeded;
	S.maxWidth = o0.maxWidth;
	S.polarity = det.pol == 1 ? "dark" : det.pol == -1 ? "light" : "both";
	S.scales = det.scales; S.rawPoints = det.rawPoints; S.points = det.alivePoints; S.noise = det.noise; S.psf = det.psf * prep.f;
	S.chains = gr.chains; S.tokens = gr.tokens; S.hasCoverage = hasCov; S.coveragePct = cov;
	S.msDetect = std::chrono::duration_cast<std::chrono::milliseconds>(t1 - t0).count();
	S.msGroup = std::chrono::duration_cast<std::chrono::milliseconds>(t2 - t1).count();
	return R;
}

} // namespace lines
