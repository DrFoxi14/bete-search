// IDSR · port C++17 · relations.js build() — DOAR partea de nucleu: portativele din graf, traducerea obiectelor nucleului
// (capete, tije, grinzi, bare) în înregistrările de ieșire, poziția capului (posOf, Pasul 2.4), sensul portativului fără
// voturile carantinei (D-C1: nicio alterație / bemol votant ⇒ regula implicită), sistemele, durata minimă pe faptele
// nucleului (D-C1 a: gol ? 2 : 2^−grinzi) cu semnalul `contradicție-umplere`, apoi semnalele nucleului cu id-urile de
// ieșire. Carantina LEGACY (alterații, steaguri, note întregi, puncte, pauze, legato-uri, linii suplimentare, măsuri,
// încredere, cerneala neexplicată) NU e portată: nu are ieșire aici. Fără inspect.js: masele lui nu sunt citite.
#pragma STDC FP_CONTRACT OFF

#include <chrono>
#include <cmath>
#include <map>

#include "relations.hpp"

namespace relations {

namespace {
constexpr double DEG = js::PI / 180;
// unghiul dintre două direcții axiale (0…π)
inline double angDiff(double a, double b) { const double d = js::mod(js::abs(a - b), js::PI); return d > js::PI / 2 ? js::PI - d : d; }

// Coordonatele de portativ ale unui punct (sistemul provizoriu): 0 = linia din mijloc, ±2 = liniile de margine, în S
double staffPosProv(const GStaff& St, double U, double V) {
	double r[5];
	for (int k = 0; k < 5; k++) r[k] = St.rows[k].a + St.rows[k].b * U;
	if (V <= r[0]) return -2 - (r[0] - V) / js::max2(1e-9, r[1] - r[0]);
	if (V >= r[4]) return 2 + (V - r[4]) / js::max2(1e-9, r[4] - r[3]);
	for (int k = 0; k < 4; k++) if (V <= r[k + 1]) return k - 2 + (V - r[k]) / js::max2(1e-9, r[k + 1] - r[k]);
	return 2;
}
// pătratul în JS: x ** 2 = x · x
inline double sq(double x) { return x * x; }
} // namespace

Out build(const lines::Result& R) {
	const auto t0 = std::chrono::steady_clock::now();
	auto msSince = [&]() { return (long long)std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - t0).count(); };
	Out G;
	const auto& lines = R.lines;
	std::unordered_map<int, const lines::Line*> byId;
	for (const auto& L : lines) byId[L->id] = L.get();
	// indexul topologic al grafului trăsăturilor (Stratul 1): trăsături și atingeri, doar citit
	Topo T;
	const bool topo = R.hasGraph;
	if (topo) strokeIndex(R.graph, T);
	// portativul din graf (Pasul 2.4); geometria doar pentru ieșire
	StaffCore SC;
	if (topo) SC = staffCore(T);
	StaffGeom SG;
	const bool hasSG = !SC.staves.empty();
	if (hasSG) SG = staffGeometry(T, SC, lines);
	const auto& staves = SG.staves;
	// (semnalele portativului: trăsăturile numite și prin primitivele lor)
	auto linesOfStrokes = [&](const std::vector<int>& zs) {
		std::vector<int> ids;
		for (int z : zs) for (int e : T.strokes[z].edges) { const auto& li = T.g->edges[e].lineIds; if (!li.empty() && !contains(ids, li[0])) ids.push_back(li[0]); }
		return sortedInts(ids);
	};
	auto linesJV = [&](const JV& zs) { return jints(linesOfStrokes(jintsOf(zs))); };
	for (const JV& sg : SC.signals) {
		JV out = sg;
		if (const JV* rows = sg.get("rows")) { std::vector<JV> a; for (const auto& r : rows->a) a.push_back(linesJV(r)); jset(out, "rowLineIds", jarr(a)); }
		if (const JV* w = sg.get("witnesses")) jset(out, "witnessLineIds", linesJV(*w));
		if (const JV* cs = sg.get("candidates")) {
			std::vector<JV> list;
			for (const JV& c : cs->a) {
				JV o = c;
				std::vector<JV> a;
				for (const auto& r : c.get("rows")->a) a.push_back(linesJV(r));
				jset(o, "rowLineIds", jarr(a));
				jset(o, "witnessLineIds", linesJV(*c.get("witnesses")));
				list.push_back(o);
			}
			jset(out, "candidates", jarr(list));
		}
		if (sg.get("kind")->s == "rânduri-atinse") {
			const auto zs = jintsOf(*sg.get("strokes"));
			std::vector<int> rows;
			std::vector<JV> ids;
			for (int z : zs) { rows.push_back(SG.rowOfStroke[z].row); ids.push_back(jints(linesOfStrokes({z}))); }
			jset(out, "staff", jnum(SG.rowOfStroke[zs[0]].staff));
			jset(out, "rows", jints(rows));
			jset(out, "lineIds", jarr(ids));
		}
		G.staffSignals.push_back(out);
	}
	// (D7: niciun portativ validat — nu se ghicește)
	if (staves.empty()) {
		G.staffSignals.push_back(jobj({{"kind", jstr("niciun-portativ")}, {"note", jstr("nicio trăsătură nu atinge exact 5 rânduri confirmate de al doilea martor (D7, D12)")}}));
		G.empty = true;
		G.ms = msSince();
		return G;
	}
	G.empty = false;
	const double th = SG.th;
	const auto d0 = SG.d0, n0 = SG.n0;
	auto Ucoord = [&](double x, double y) { return x * d0[0] + y * d0[1]; };
	// portativul unui punct, în sistemul provizoriu (semn +1): cel mai apropiat (|pos| minim, în dreptul lui)
	struct Prov { int k; const GStaff* St; double U, V, pv, score; };
	auto provAt = [&](double x, double y) {
		const double U = Ucoord(x, y), V = x * n0[0] + y * n0[1];
		Prov best{-1, nullptr, 0, 0, 0, 0};
		for (size_t k = 0; k < staves.size(); k++) {
			const GStaff& St = staves[k];
			const double pv = staffPosProv(St, U, V), out = js::max({0, St.U0 - 2 * St.S - U, U - St.U1 - 2 * St.S}) / St.S, score = js::abs(pv) + 4 * out;
			if (best.k < 0 || score < best.score) best = Prov{(int)k, &St, U, V, pv, score};
		}
		return best;
	};
	std::vector<double> Ss;
	for (const auto& St : staves) Ss.push_back(St.S);
	const double S0 = median(Ss);

	// --- NUCLEUL (Pașii 2.1–2.3): capete, tije, bare de măsură, grinzi — numai din graful trăsăturilor (noteCore) ---
	const NoteCore core = noteCore(T, SG.rowOf, lines, SG.rowOfStroke);
	const auto& rowOf = SG.rowOf;
	const auto& gN = T.g->nodes;
	const auto& gE = T.g->edges;
	// (primitivele care dețin muchiile unor trăsături — fără rândurile de portativ —, cea mai lungă întâi)
	auto primOf = [&](const std::vector<int>& sids) {
		js::OMap<int, double> w;
		for (int z : sids) for (int e : T.strokes[z].edges) {
			if (gE[e].lineIds.empty()) continue;
			const int id = gE[e].lineIds[0];
			if (rowOf.has(id)) continue;
			double& v = w.at(id);
			v = js::orv(v, 0) + js::orv(gE[e].length, 0);
		}
		auto es = w.items;
		js::sortBy(es, [](const std::pair<int, double>& p, const std::pair<int, double>& q) { const double d = q.second - p.second; return js::truthy(d) ? d : (double)(p.first - q.first); });
		std::vector<int> ids;
		for (const auto& kv : es) ids.push_back(kv.first);
		return ids;
	};
	auto widthOf = [&](const std::vector<int>& sids) {
		std::vector<double> ws;
		for (int z : sids) for (int e : T.strokes[z].edges) for (double x : gE[e].widths) ws.push_back(x);
		return median(ws);
	};
	// (forma unei mulțimi de puncte, din momente — doar pentru ieșire: mărimea și axa capului)
	struct Shape { double cx, cy, a, b, axis; };
	auto shapeOfPts = [&](const std::vector<Pair>& pts, Shape& sh) {
		if (pts.empty()) return false;
		double sx = 0, sy = 0;
		for (const auto& p : pts) { sx += p[0]; sy += p[1]; }
		const double n = (double)pts.size(), cx = sx / n, cy = sy / n;
		double xx = 0, yy = 0, xy = 0;
		for (const auto& p : pts) { xx += sq(p[0] - cx); yy += sq(p[1] - cy); xy += (p[0] - cx) * (p[1] - cy); }
		xx /= n; yy /= n; xy /= n;
		const double tr = xx + yy, det = xx * yy - xy * xy, l1 = tr / 2 + js::sqrt(js::max2(0, tr * tr / 4 - det)), l2 = js::max2(0, tr - l1);
		const double ang = 0.5 * js::atan2(2 * xy, xx - yy);
		sh = Shape{cx, cy, 2 * js::sqrt(l1), 2 * js::sqrt(l2), js::mod(js::mod(ang, js::PI) + js::PI, js::PI)};
		return true;
	};
	auto runPts = [](const std::vector<lines::Run>& runs) {
		std::vector<Pair> out;
		for (const auto& r : runs) for (double x = js::round(r[1]); x <= js::round(r[2]); x++) out.push_back(Pair{{x, r[0]}});
		return out;
	};
	struct IHead { int id; double x, y, a, b, axis, area; bool hollow; int region; std::vector<int> stems; int staff = -1; };
	std::vector<IHead> heads;
	std::unordered_map<int, int> headOfRegion;
	auto headFor = [&](int rid) -> IHead& {
		auto it = headOfRegion.find(rid);
		if (it != headOfRegion.end()) return heads[it->second];
		const Region& g = core.regions[rid];
		const std::vector<Pair> pts = g.ring ? g.points : runPts(g.runs);
		Shape sh{g.x, g.y, 0, 0, 0};
		shapeOfPts(pts, sh);
		IHead Hh;
		Hh.id = (int)heads.size(); Hh.x = g.x; Hh.y = g.y; Hh.a = sh.a; Hh.b = sh.b; Hh.axis = sh.axis;
		Hh.area = g.ring ? js::PI * sh.a * sh.b : g.area; Hh.hollow = g.hollow; Hh.region = rid;
		headOfRegion[rid] = Hh.id;
		heads.push_back(Hh);
		return heads.back();
	};
	struct IStem { int id, lineId; std::vector<int> lineIds; int staff; double x1, y1, x2, y2; int headEnd; std::vector<int> heads, beams; int beamCount; double U, S, len; int stroke; std::vector<int> altBeamCounts; };
	std::vector<IStem> keep;
	for (const auto& cs : core.stems) {
		const Stroke& s = T.strokes[cs.stroke];
		const auto &a = gN[s.ends[0]], &b = gN[s.ends[1]];
		const double mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
		const Prov pa = provAt(mx, my);
		const auto ids = primOf({cs.stroke});
		IStem st{cs.id, ids.empty() ? -1 : ids[0], ids, pa.k, a.x, a.y, b.x, b.y, cs.free < 0 ? -1 : 1 - cs.free, {}, cs.beams, cs.beamCount, Ucoord(mx, my), pa.St->S, cs.pos.back() / pa.St->S, cs.stroke, cs.altBeamCounts};
		for (int rid : cs.regions) {
			IHead& Hh = headFor(rid);
			st.heads.push_back(Hh.id);
			if (!contains(Hh.stems, st.id)) Hh.stems.push_back(st.id);
		}
		keep.push_back(std::move(st));
	}
	struct IBeam { int id, lineId; std::vector<int> lineIds; double x1, y1, x2, y2, thickness; std::vector<int> stems, strokes; };
	std::vector<IBeam> beams;
	for (const auto& B : core.beams) {
		std::vector<int> endIds;
		for (int z : B.strokes) if (!T.strokes[z].closed) for (int n : T.strokes[z].ends) if (!contains(endIds, n)) endIds.push_back(n);
		const lines::GNode *p = endIds.empty() ? nullptr : &gN[endIds.front()], *q = endIds.empty() ? nullptr : &gN[endIds.back()];
		double dm = -1;
		for (int ia : endIds) for (int ib : endIds) { const auto &na = gN[ia], &nb = gN[ib]; const double d = js::hypot(na.x - nb.x, na.y - nb.y); if (d > dm) { dm = d; p = &na; q = &nb; } }
		const auto ids = primOf(B.strokes);
		beams.push_back(IBeam{B.id, ids.empty() ? -1 : ids[0], ids, p ? p->x : 0, p ? p->y : 0, q ? q->x : 0, q ? q->y : 0, widthOf(B.strokes), B.stems, B.strokes});
	}
	// (barele de măsură; `thick` — felul barei compuse — e al carantinei LEGACY și nu se dă aici)
	std::vector<OBar> barlines;
	for (size_t i = 0; i < core.bars.size(); i++) {
		const auto& b = core.bars[i];
		const Stroke& s = T.strokes[b.stroke];
		const auto &na = gN[s.ends[0]], &nb = gN[s.ends[1]];
		const auto ids = primOf({b.stroke});
		OBar o;
		o.id = (int)i; o.lineId = ids.empty() ? -1 : ids[0]; o.lineIds = ids; o.staves = b.staves; o.thickness = widthOf({b.stroke});
		o.x1 = na.x; o.y1 = na.y; o.x2 = nb.x; o.y2 = nb.y; o.U = Ucoord((na.x + nb.x) / 2, (na.y + nb.y) / 2); o.stroke = b.stroke;
		barlines.push_back(std::move(o));
	}
	// portativul fiecărui cap cu tije (în sistemul provizoriu)
	for (auto& Hh : heads) { if (Hh.stems.empty()) continue; Hh.staff = provAt(Hh.x, Hh.y).k; }
	// --- 5. SENSUL PORTATIVULUI: votul vine din carantină (alterații, bemoli); fără ea e 0 ⇒ regula implicită (D-C1) ---
	const int vote = 0;
	const int sign = d0[0] > 1e-9 || (js::abs(d0[0]) <= 1e-9 && d0[1] > 0) ? 1 : -1;
	const auto& finalStems = keep;
	std::vector<OBeamStem> beamStem;
	for (const auto& st : finalStems) for (int b : st.beams) beamStem.push_back(OBeamStem{b, st.id});
	std::unordered_set<int> finalId;
	for (const auto& st : finalStems) finalId.insert(st.id);
	for (auto& B : beams) { std::vector<int> f; for (int id : B.stems) if (finalId.count(id)) f.push_back(id); B.stems = f; }
	// grupuri de grinzi: tijele legate prin aceeași grindă
	std::unordered_map<int, int> parent;
	for (const auto& st : finalStems) parent[st.id] = st.id;
	auto find = [&](int x) { while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
	for (const auto& B : beams) for (size_t k = 1; k < B.stems.size(); k++) { const int l = find(B.stems[k]); const int r = find(B.stems[0]); parent[l] = r; }
	js::OMap<int, std::vector<int>> groups;
	for (const auto& st : finalStems) if (!st.beams.empty()) groups.at(find(st.id)).push_back(st.id);
	std::unordered_set<int> usedHead;
	for (const auto& st : finalStems) for (int k : st.heads) usedHead.insert(k);

	// --- sistemul final și proiecția ---
	G.theta = th / DEG;
	G.thetaStaff = js::mod(js::mod((sign > 0 ? th : th + js::PI) / DEG, 360) + 360, 360);
	G.d = {{sign * d0[0], sign * d0[1]}};
	G.n = {{sign * n0[0], sign * n0[1]}};
	G.d0 = d0; G.n0 = n0; G.sign = sign; G.S = S0; G.votes = vote;
	for (size_t k = 0; k < staves.size(); k++) {
		const auto& St = staves[k];
		OStaff o;
		o.id = (int)k; o.S = St.S; o.thickness = St.thickness; o.U0 = St.U0; o.U1 = St.U1; o.rows = St.rows;
		G.staves.push_back(std::move(o));
	}
	struct Proj { double u, v; };
	auto project = [&](double x, double y, int staffId) {
		const GStaff& St = staves[staffId];
		const double U = x * d0[0] + y * d0[1], V = x * n0[0] + y * n0[1], pv = staffPosProv(St, U, V);
		return Proj{sign > 0 ? (U - St.U0) / St.S : (St.U1 - U) / St.S, sign * pv};
	};

	// poziția unui cap din nucleu (Pasul 2.4): incidență și ordine față de rânduri, nu rotunjirea unei distanțe
	std::unordered_map<int, std::vector<const lines::Line*>> rowBandLines;
	for (const auto& kv : rowOf.items) { auto it = byId.find(kv.first); if (it == byId.end()) continue; rowBandLines[kv.second.staff * 16 + kv.second.row].push_back(it->second); }
	std::vector<JV> posSignals;
	auto posOf = [&](const IHead& Hh, const Proj& q) {
		const double proj = js::round(2 * q.v) / 2;
		const Region& g = core.regions[Hh.region];
		const GStaff& St = staves[Hh.staff];
		const std::vector<Pair> pts = g.ring ? g.points : runPts(g.runs);
		// (cerneala proprie a masei: fără benzile primitivelor care o ating — rădăcina tijei e a tijei, nu a capului)
		std::vector<const lines::Line*> touching;
		if (!g.ring) {
			ISet ids;
			for (int n : T.g->masses[g.mass].nodes) for (int z : T.strokesAt[n]) for (int e : T.strokes[z].edges) for (int id : gE[e].lineIds) ids.add(id);
			for (int id : ids.v) { auto it = byId.find(id); if (it != byId.end()) touching.push_back(it->second); }
		}
		std::vector<int> slots;
		for (const auto& p : pts) {
			const double x = p[0], y = p[1];
			bool inBand = false;
			for (int j = 0; j < (int)St.rows.size() && !inBand; j++) {
				auto it = rowBandLines.find(Hh.staff * 16 + j);
				if (it != rowBandLines.end()) for (const auto* L : it->second) if (lineBand(*L, x, y)) { inBand = true; break; }
			}
			if (!inBand) for (const auto* L : touching) if (lineBand(*L, x, y)) { inBand = true; break; }
			if (inBand) continue;
			const double U = x * d0[0] + y * d0[1], V = x * n0[0] + y * n0[1];
			int c = 0;
			for (const auto& Rw : St.rows) if (V > Rw.a + Rw.b * U) c++;
			if (!contains(slots, c)) slots.push_back(c);
		}
		const std::vector<int> sl = sortedInts(slots);
		if (sl.empty()) return proj;
		bool has = false;
		double pv = 0;
		if (sl.size() == 1 && sl[0] >= 1 && sl[0] <= 4) { pv = sl[0] - 2.5; has = true; }      // între rândurile sl−1 și sl
		else if (sl.size() == 2 && sl[1] == sl[0] + 1) { pv = sl[0] - 2; has = true; }           // rândul sl[0] trece prin cap
		else if (sl.size() > 2 || (sl.size() == 2 && sl[1] != sl[0] + 1)) {
			posSignals.push_back(jobj({{"kind", jstr("poziție-contradictorie")}, {"regions", jints({Hh.region})}, {"spaces", jints(sl)}, {"note", jstr("cerneala capului e de ambele părți a mai multor rânduri")}}));
			return proj;
		}
		return has ? sign * pv : proj;
	};

	// capete: numerotare finală (doar cele legate de tije păstrate)
	std::unordered_map<int, int> headMap;
	for (const auto& Hh : heads) {
		if (!usedHead.count(Hh.id)) continue;
		const Proj q = project(Hh.x, Hh.y, Hh.staff);
		const double S = staves[Hh.staff].S;
		OHead h;
		h.id = (int)G.heads.size(); h.x = Hh.x; h.y = Hh.y; h.staff = Hh.staff; h.u = q.u; h.v = q.v; h.pos = posOf(Hh, q); h.hollow = Hh.hollow;
		h.area = js::orv(Hh.area, 0) / (S * S); h.size0 = 2 * Hh.a / S; h.size1 = 2 * Hh.b / S; h.axis = Hh.axis; h.split = false;
		const Region& g = core.regions[Hh.region];
		h.hasFillAlt = g.hasFillAlt; h.altFaces = g.pockets;
		headMap[Hh.id] = h.id;
		G.heads.push_back(std::move(h));
	}
	for (const auto& st : finalStems) {
		const Proj pA = project(st.x1, st.y1, st.staff), pB = project(st.x2, st.y2, st.staff);
		const int top = pA.v < pB.v ? 0 : 1; // capătul de sus (v mai mic)
		const int he = st.headEnd;
		OStem o;
		o.id = st.id; o.lineId = st.lineId; o.lineIds = st.lineIds; o.staff = st.staff; o.x1 = st.x1; o.y1 = st.y1; o.x2 = st.x2; o.y2 = st.y2;
		o.dir = he < 0 ? 0 : he == top ? 2 : 1; // capetele jos ⇒ tija urcă
		const double uS = (pA.u + pB.u) / 2;
		if (he >= 0) {
			o.hasHead = true;
			o.headPoint = he == 0 ? Pair{{st.x1, st.y1}} : Pair{{st.x2, st.y2}};
			o.freePoint = he == 0 ? Pair{{st.x2, st.y2}} : Pair{{st.x1, st.y1}};
		}
		o.u = uS; o.vTop = js::min2(pA.v, pB.v); o.vBottom = js::max2(pA.v, pB.v); o.length = st.len;
		o.beams = st.beams; o.beamCount = st.beamCount; o.altBeamCounts = st.altBeamCounts;
		for (int k : st.heads) {
			auto hm = headMap.find(k);
			if (hm == headMap.end()) continue;
			OHead& h = G.heads[hm->second];
			o.heads.push_back(h.id);
			if (!contains(h.stems, st.id)) h.stems.push_back(st.id);
			G.headStem.push_back(OHeadStem{st.id, h.id, h.u < uS, he < 0 ? 0 : he == top ? 1 : 2, h.hollow, h.v, h.pos, h.split});
		}
		G.stems.push_back(std::move(o));
	}
	for (auto& B : beams) {
		bool any = false;
		for (int id : B.stems) if (finalId.count(id)) any = true;
		if (!any) continue;
		std::vector<int> f;
		for (int id : B.stems) if (finalId.count(id)) f.push_back(id);
		const double a = js::atan2(B.y2 - B.y1, B.x2 - B.x1), rel = angDiff(js::mod(js::mod(a, js::PI) + js::PI, js::PI), th) / DEG;
		OBeam o;
		o.id = B.id; o.lineId = B.lineId; o.lineIds = B.lineIds; o.x1 = B.x1; o.y1 = B.y1; o.x2 = B.x2; o.y2 = B.y2; o.thickness = B.thickness;
		o.stems = f; o.strokes = B.strokes; o.angle = rel; o.thicknessS = B.thickness / staves[provAt((B.x1 + B.x2) / 2, (B.y1 + B.y2) / 2).k].S;
		G.beams.push_back(std::move(o));
	}
	{
		std::vector<OBeamStem> f;
		for (const auto& l : beamStem) if (finalId.count(l.stemId)) f.push_back(l);
		G.beamStem = f;
	}
	std::unordered_map<int, const OStem*> stemById;
	for (const auto& s : G.stems) stemById[s.id] = &s;
	for (const auto& kv : groups.items) {
		std::vector<int> g;
		for (int id : kv.second) if (finalId.count(id)) { auto it = stemById.find(id); if (it != stemById.end() && !it->second->beams.empty()) g.push_back(id); }
		if (!g.empty()) G.beamGroups.push_back(g);
	}

	// --- 10. DURATE (D-C1 a): cap gol = 2, cap plin = 1 / 2^grinzi — pe faptele nucleului (fără steaguri și puncte, care
	// sunt ale carantinei). Un cap gol pe o tijă cu grinzi contrazice regula notației: se semnalează, nu se rescrie ---
	std::vector<JV> fillSignals;
	for (auto& h : G.heads) {
		const OStem* s = h.stems.empty() ? nullptr : stemById[h.stems[0]];
		const int k = s ? s->beamCount : 0;
		if (k > 0 && h.hollow) fillSignals.push_back(jobj({{"kind", jstr("contradicție-umplere")}, {"heads", jints({h.id})}, {"stems", jints({s->id})}, {"fill", jstr("gol")}, {"beamCount", jnum(s->beamCount)}, {"flagCount", jnum(0)}, {"note", jstr("cap gol pe o tijă cu grinzi sau steaguri")}}));
		h.duration = h.hollow ? 2 : 1 / std::ldexp(1.0, k);
	}

	// --- 11. SISTEMELE: o bară care trece prin mai multe portative consecutive le pune în același sistem ---
	for (auto& b : barlines) {
		const double S = staves[b.staves[0]].S;
		for (int k : b.staves) b.u.emplace_back(k, project((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, k).u);
		b.thicknessS = b.thickness / S;
		b.multi = b.staves.size() > 1;
	}
	std::vector<int> spar(staves.size());
	for (size_t k = 0; k < spar.size(); k++) spar[k] = (int)k;
	auto sroot = [&](int k) { while (spar[k] != k) { spar[k] = spar[spar[k]]; k = spar[k]; } return k; };
	for (const auto& b : barlines) for (size_t i = 1; i < b.staves.size(); i++) { const int l = sroot(b.staves[i]); const int r = sroot(b.staves[0]); spar[l] = r; }
	std::vector<int> vOrder(staves.size());
	for (size_t k = 0; k < vOrder.size(); k++) vOrder[k] = (int)k;
	js::sortBy(vOrder, [&](int a, int b) { return sign * (staves[a].rows[2].a - staves[b].rows[2].a); }); // de sus în jos
	std::unordered_map<int, int> sysMap;
	for (int k : vOrder) {
		const int r = sroot(k);
		if (!sysMap.count(r)) { sysMap[r] = (int)G.systems.size(); G.systems.push_back(OSystem{(int)G.systems.size(), {}}); }
		G.systems[sysMap[r]].staves.push_back(k);
	}
	for (auto& St : G.staves) St.system = sysMap[sroot(St.id)];
	G.barlines = std::move(barlines);

	// --- semnalele nucleului — ambiguitățile expuse — și contradicțiile de umplere și de poziție, cu id-urile de ieșire
	// (în JS stau pe măsura primei tije numite; măsurile sunt ale carantinei, deci aici stau într-o listă) ---
	std::unordered_map<int, int> headOfRegionOut;
	for (const auto& Hh : heads) { auto hm = headMap.find(Hh.id); if (hm != headMap.end()) headOfRegionOut[Hh.region] = hm->second; }
	for (auto& sg : posSignals) {
		std::vector<int> st;
		for (int r : jintsOf(*sg.get("regions"))) { auto it = headOfRegionOut.find(r); if (it != headOfRegionOut.end()) for (int id : G.heads[it->second].stems) st.push_back(id); }
		jset(sg, "stems", jints(st));
	}
	std::vector<const JV*> all;
	for (const auto& sg : core.signals) all.push_back(&sg);
	for (const auto& sg : fillSignals) all.push_back(&sg);
	for (const auto& sg : posSignals) all.push_back(&sg);
	for (const JV* sg : all) {
		std::vector<int> ids;
		if (const JV* st = sg->get("stems")) for (int id : jintsOf(*st)) if (stemById.count(id)) ids.push_back(id);
		JV out = *sg;
		jset(out, "stems", jints(ids));
		if (const JV* rs = sg->get("regions")) {
			std::vector<int> hs;
			for (int r : jintsOf(*rs)) { auto it = headOfRegionOut.find(r); if (it != headOfRegionOut.end()) hs.push_back(it->second); }
			jset(out, "heads", jints(hs));
			jdel(out, "regions");
		}
		G.signals.push_back(out);
	}
	G.inspected = (int)keep.size();
	G.strokes = (int)T.strokes.size();
	G.ms = msSince();
	return G;
}

// ------------------------------------------------------------------ scrierea (contractul nucleului; cheile în ordinea JS)
void writeJV(io::JW& j, const JV& v) {
	switch (v.kind) {
		case JV::Null: j.null(); break;
		case JV::Bool: j.boolean(v.b); break;
		case JV::Num: numOrNull(j, v.n); break;
		case JV::Str: j.str(v.s); break;
		case JV::Arr: j.beginArr(); for (const auto& x : v.a) writeJV(j, x); j.endArr(); break;
		case JV::Obj: j.beginObj(); for (const auto& kv : v.o) { j.key(kv.first.c_str()); writeJV(j, kv.second); } j.endObj(); break;
	}
}

namespace {
void ints(io::JW& j, const std::vector<int>& a) { j.beginArr(); for (int x : a) j.integer(x); j.endArr(); }
void kn(io::JW& j, const char* k, double x) { j.key(k); numOrNull(j, x); }
void pair(io::JW& j, const std::array<double, 2>& p) { j.beginArr(); numOrNull(j, p[0]); numOrNull(j, p[1]); j.endArr(); }
void lineId(io::JW& j, int id) { j.key("lineId"); if (id < 0) j.null(); else j.integer(id); }
const char* upDown(int c) { return c == 1 ? "sus" : "jos"; }
} // namespace

void write(io::JW& j, const Out& G) {
	j.beginObj();
	j.key("frame"); j.beginObj();
	if (G.empty) {
		j.key("theta"); j.null(); j.key("thetaStaff"); j.null(); j.key("S"); j.null(); j.ki("sign", 1); j.ks("orientation", "nedeterminată");
	} else {
		kn(j, "theta", G.theta); kn(j, "thetaStaff", G.thetaStaff);
		j.key("d"); pair(j, G.d); j.key("n"); pair(j, G.n); j.key("d0"); pair(j, G.d0); j.key("n0"); pair(j, G.n0);
		j.ki("sign", G.sign); kn(j, "S", G.S); j.ks("orientation", "implicită"); j.ki("votes", G.votes);
	}
	j.endObj();
	j.key("staves"); j.beginArr();
	for (const auto& s : G.staves) {
		j.beginObj();
		j.ki("id", s.id); kn(j, "S", s.S); kn(j, "thickness", s.thickness); kn(j, "U0", s.U0); kn(j, "U1", s.U1);
		j.key("rows"); j.beginArr(); for (const auto& R : s.rows) { j.beginObj(); kn(j, "a", R.a); kn(j, "b", R.b); j.key("lineIds"); ints(j, R.ids); j.endObj(); } j.endArr();
		j.key("lineIds"); j.beginArr(); for (const auto& R : s.rows) ints(j, R.ids); j.endArr();
		j.ki("system", s.system);
		j.endObj();
	}
	j.endArr();
	j.key("systems"); j.beginArr(); for (const auto& s : G.systems) { j.beginObj(); j.ki("id", s.id); j.key("staves"); ints(j, s.staves); j.endObj(); } j.endArr();
	j.key("barlines"); j.beginArr();
	for (const auto& b : G.barlines) {
		j.beginObj();
		j.ki("id", b.id); lineId(j, b.lineId); j.key("lineIds"); ints(j, b.lineIds); j.key("staves"); ints(j, b.staves);
		kn(j, "thickness", b.thickness); kn(j, "x1", b.x1); kn(j, "y1", b.y1); kn(j, "x2", b.x2); kn(j, "y2", b.y2); kn(j, "U", b.U); j.ki("stroke", b.stroke);
		kn(j, "thicknessS", b.thicknessS);
		// (u: obiect cu chei întregi — JSON.stringify le scrie în ordine numerică crescătoare)
		auto u = b.u;
		std::stable_sort(u.begin(), u.end(), [](const std::pair<int, double>& p, const std::pair<int, double>& q) { return p.first < q.first; });
		j.key("u"); j.beginObj(); for (const auto& kv : u) { const std::string k = std::to_string(kv.first); j.key(k.c_str()); numOrNull(j, kv.second); } j.endObj();
		j.kb("multi", b.multi);
		j.endObj();
	}
	j.endArr();
	j.key("stems"); j.beginArr();
	for (const auto& s : G.stems) {
		j.beginObj();
		j.ki("id", s.id); lineId(j, s.lineId); j.key("lineIds"); ints(j, s.lineIds); j.ki("staff", s.staff);
		kn(j, "x1", s.x1); kn(j, "y1", s.y1); kn(j, "x2", s.x2); kn(j, "y2", s.y2);
		j.key("headPoint"); if (s.hasHead) pair(j, s.headPoint); else j.null();
		j.key("freePoint"); if (s.hasHead) pair(j, s.freePoint); else j.null();
		kn(j, "u", s.u); kn(j, "vTop", s.vTop); kn(j, "vBottom", s.vBottom); kn(j, "length", s.length);
		j.key("dir"); if (s.dir == 0) j.null(); else j.str(upDown(s.dir));
		j.key("heads"); ints(j, s.heads); j.key("beams"); ints(j, s.beams); j.ki("beamCount", s.beamCount);
		j.key("alternatives"); j.beginArr();
		for (int bc : s.altBeamCounts) { j.beginObj(); j.kn("p", 0.5); j.ki("beamCount", bc); j.ks("source", "grindă pe linie"); j.endObj(); }
		j.endArr();
		j.endObj();
	}
	j.endArr();
	j.key("heads"); j.beginArr();
	for (const auto& h : G.heads) {
		j.beginObj();
		j.ki("id", h.id); kn(j, "x", h.x); kn(j, "y", h.y); j.ki("staff", h.staff); kn(j, "u", h.u); kn(j, "v", h.v); kn(j, "pos", h.pos); j.kb("hollow", h.hollow);
		kn(j, "area", h.area); j.key("size"); pair(j, {{h.size0, h.size1}}); kn(j, "axis", h.axis); j.kb("split", h.split);
		j.key("stems"); ints(j, h.stems); kn(j, "duration", h.duration);
		j.key("alternatives"); j.beginArr();
		if (h.hasFillAlt) { j.beginObj(); j.kn("p", 0.5); j.ks("fill", "gol"); j.ks("source", "buzunar închis cu ajutorul altui simbol (D5)"); j.key("faces"); ints(j, h.altFaces); j.endObj(); }
		j.endArr();
		j.endObj();
	}
	j.endArr();
	j.key("beams"); j.beginArr();
	for (const auto& b : G.beams) {
		j.beginObj();
		j.ki("id", b.id); j.ks("kind", "linie"); lineId(j, b.lineId); j.key("lineIds"); ints(j, b.lineIds); j.key("massIds"); j.beginArr(); j.endArr();
		kn(j, "x1", b.x1); kn(j, "y1", b.y1); kn(j, "x2", b.x2); kn(j, "y2", b.y2); kn(j, "thickness", b.thickness);
		j.key("stems"); ints(j, b.stems); j.key("strokes"); ints(j, b.strokes); kn(j, "angle", b.angle); kn(j, "thicknessS", b.thicknessS);
		j.endObj();
	}
	j.endArr();
	j.key("beamGroups"); j.beginArr(); for (const auto& g : G.beamGroups) ints(j, g); j.endArr();
	j.key("links"); j.beginObj();
	j.key("headStem"); j.beginArr();
	for (const auto& l : G.headStem) {
		j.beginObj();
		j.ki("stemId", l.stemId); j.ki("headId", l.headId); j.ks("side", l.left ? "stânga" : "dreapta");
		j.key("end"); if (l.end == 0) j.null(); else j.str(upDown(l.end));
		j.kb("hollow", l.hollow); kn(j, "v", l.v); kn(j, "pos", l.pos); j.kb("split", l.split);
		j.endObj();
	}
	j.endArr();
	j.key("beamStem"); j.beginArr(); for (const auto& l : G.beamStem) { j.beginObj(); j.ki("beamId", l.beamId); j.ki("stemId", l.stemId); j.endObj(); } j.endArr();
	j.endObj();
	j.key("signals"); j.beginArr(); for (const auto& s : G.signals) writeJV(j, s); j.endArr();
	j.key("staffSignals"); j.beginArr(); for (const auto& s : G.staffSignals) writeJV(j, s); j.endArr();
	j.key("stats"); j.beginObj(); j.ki("ms", G.ms); if (!G.empty) { j.ki("inspected", G.inspected); j.ki("strokes", G.strokes); } j.endObj();
	j.endObj();
}

} // namespace relations
