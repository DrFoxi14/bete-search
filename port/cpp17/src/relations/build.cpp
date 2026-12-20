// IDSR · port C++17 · relations.js build() — DOAR partea de nucleu: portativele din graf, traducerea obiectelor nucleului
// (capete, tije, grinzi, bare) în înregistrările de ieșire, poziția capului (posOf, Pasul 2.4), sensul portativului fără
// voturile carantinei (D-C1: nicio alterație / bemol votant ⇒ regula implicită), sistemele, durata minimă pe faptele
// nucleului (D-C1 a: gol ? 2 : 2^−grinzi) cu semnalul `contradicție-umplere`, apoi semnalele nucleului cu id-urile de
// ieșire. Carantina LEGACY (alterații, steaguri, note întregi, puncte, pauze, legato-uri, linii suplimentare, măsuri,
// încredere, cerneala neexplicată) NU e portată: nu are ieșire aici. Fără inspect.js: masele lui nu sunt citite.
#pragma STDC FP_CONTRACT OFF

#include <chrono>
#include <cmath>
#include <functional>
#include <map>
#include <set>

#include "relations.hpp"
#include "rest.hpp"
#include "symbols.hpp"

namespace relations {

namespace {
constexpr double DEG = js::PI / 180;
// unghiul dintre două direcții axiale (0…π)
inline double angDiff(double a, double b) { const double d = js::mod(js::abs(a - b), js::PI); return d > js::PI / 2 ? js::PI - d : d; }

// (staffPosProv: relations.hpp, comună cu noteCore)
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
	// (sprint MUSCIMA, Blocul 1) portativele din imagine: unesc / completează / înlocuiesc candidații din graf
	if (topo && R.model) SC = fuseImageStaves(T, SC, staffImage(*R.model, R.fx, R.fy), R.model.get());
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
	// (2f) CONTEXTUL fiecărui element din res.residual / res.disagree (Stratul 1): obiectele nucleului pe care le atinge, prin
	//      muchiile, nodurile și masele lui — muchie → trăsătura ei → rând de portativ, tijă, grindă, bară sau inelul unui cap;
	//      masă → capul ei; altfel trăsătura / masa rămâne neclasificată —, apoi portativul (prin incidență, altfel prin
	//      incluziune între rândurile de margine) și măsura (ordinea u față de bare). Numai incidență și ordine: nicio
	//      distanță, nicio durată, niciun verdict. Hărțile se umplu după nucleu; fără portativ rămân goale.
	std::unordered_map<int, std::array<int, 2>> rowOfZ;                       // trăsătură → (portativ, rând)
	std::unordered_map<int, std::vector<int>> stemOfZ, beamOfZ, barOfZ;      // trăsătură → tijele / grinzile / barele ieșirii
	std::unordered_map<int, std::vector<int>> headOfE, headOfM;              // muchie (inel) / masă → capetele ieșirii
	auto addU = [](std::vector<int>& v, int x) { if (!contains(v, x)) v.push_back(x); };
	auto touchJV = [&](const lines::GTouch& t) {
		std::vector<int> hs, ss, bs, ba, zs, ms;
		std::set<std::pair<int, int>> rs;
		auto edge = [&](int e) {
			const int z = T.strokeOf[e];
			bool any = false;
			if (auto it = rowOfZ.find(z); it != rowOfZ.end()) { rs.insert({it->second[0], it->second[1]}); any = true; }
			if (auto it = stemOfZ.find(z); it != stemOfZ.end()) { for (int x : it->second) addU(ss, x); any = true; }
			if (auto it = beamOfZ.find(z); it != beamOfZ.end()) { for (int x : it->second) addU(bs, x); any = true; }
			if (auto it = barOfZ.find(z); it != barOfZ.end()) { for (int x : it->second) addU(ba, x); any = true; }
			if (auto it = headOfE.find(e); it != headOfE.end()) { for (int x : it->second) addU(hs, x); any = true; }
			if (!any) addU(zs, z);
		};
		auto mass = [&](int m) {
			if (auto it = headOfM.find(m); it != headOfM.end()) for (int x : it->second) addU(hs, x);
			else addU(ms, m);
		};
		for (int e : t.edges) edge(e);
		for (int n : t.nodes) { for (int e : T.inc[n]) edge(e); for (int m : T.g->nodes[n].masses) mass(m); }
		for (int m : t.masses) mass(m);
		std::vector<JV> rows;
		for (const auto& r : rs) rows.push_back(jints({r.first, r.second}));
		return jobj({{"heads", jints(sortedInts(hs))}, {"stems", jints(sortedInts(ss))}, {"beams", jints(sortedInts(bs))}, {"barlines", jints(sortedInts(ba))},
			{"rows", jarr(rows)}, {"strokes", jints(sortedInts(zs))}, {"masses", jints(sortedInts(ms))}});
	};
	// where(cutie, atingeri, element): pune "staves" și "measures" în element
	auto emit2f = [&](const std::function<void(const std::array<double, 4>&, const JV&, JV&)>& where) {
		if (!topo) return;
		for (const auto& Rz : R.graph.residual) {
			const JV tc = touchJV(Rz.touches);
			// clasa: „contur-masă” rămâne numai dacă singura masă atinsă e un cap clasificat de nucleu; altfel „neexplicat”
			bool rim = Rz.cls == "contur-masă" && Rz.touches.masses.size() == 1 && headOfM.count(Rz.touches.masses[0]);
			// colțul cap–tijă: o singură masă, un cap clasificat, iar toate muchiile atinse (dacă sunt) ale unei tije care poartă
			// acel cap și toate nodurile atinse ale acelei tije ori ale masei — cerneala de contur a notei, nu alt obiect
			if (!rim && Rz.touches.masses.size() == 1) {
				const int m0 = Rz.touches.masses[0];
				auto hm = headOfM.find(m0);
				if (hm != headOfM.end()) {
					std::vector<int> zs;
					bool ok = true;
					for (int e : Rz.touches.edges) {
						const int z = T.strokeOf[e];
						auto it = stemOfZ.find(z);
						bool carries = false;
						if (it != stemOfZ.end()) for (int sid : it->second) for (const auto& st : G.stems) if (st.id == sid) for (int h : st.heads) if (contains(hm->second, h)) carries = true;
						if (!carries) { ok = false; break; }
						addU(zs, z);
					}
					for (int n : Rz.touches.nodes) if (ok) {
						bool own = contains(T.g->nodes[n].masses, m0);
						for (int z : zs) if (contains(T.strokes[z].nodes, n)) own = true;
						if (!own) ok = false;
					}
					rim = ok;
				}
			}
			JV o = jobj({{"id", jnum(Rz.id)}, {"class", jstr(rim ? "contur-masă" : "neexplicat")}});
			where(Rz.box, tc, o);
			jset(o, "touches", tc);
			G.residual.push_back(o);
		}
		for (const auto& D : R.graph.disagree) {
			const JV tc = touchJV(D.touches);
			JV o = jobj({{"id", jnum(D.id)}, {"kind", jstr(D.kind)}});
			if (!D.cls.empty()) jset(o, "class", jstr(D.cls));
			where(D.box, tc, o);
			jset(o, "touches", tc);
			if (D.kind == "conexiune") { jset(o, "a", touchJV(D.a)); jset(o, "b", touchJV(D.b)); }
			G.disagree.push_back(o);
		}
	};
	// (D7: niciun portativ validat — nu se ghicește)
	if (staves.empty()) {
		G.staffSignals.push_back(jobj({{"kind", jstr("niciun-portativ")}, {"note", jstr("nicio trăsătură nu atinge exact 5 rânduri confirmate de al doilea martor (D7, D12)")}}));
		G.empty = true;
		emit2f([&](const std::array<double, 4>&, const JV&, JV& o) { jset(o, "staves", jints({})); jset(o, "measures", jarr({})); });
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
	// (sprint MUSCIMA, Blocul 2) simbolurile din imagine (cheile): cerneala lor iese din piscina capetelor, tijelor și barelor
	SymbolMap SY;
	if (topo && R.model && hasSG) SY = findSymbols(*R.model, R.fx, R.fy, SG);
	const NoteCore core = noteCore(T, SG.rowOf, lines, SG.rowOfStroke, &SG, &SY, topo && hasSG ? R.model.get() : nullptr, R.fx, R.fy);
	G.symbols = core.symbols;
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
	// (D11, S1-B: o masă despicată prin incidență are părți — fiecare un cap al ieșirii; amb: [i, fanta] = tăietura dintre
	//  părțile i și i+1 e ambiguă, cu citirea „un cap” în fanta dată)
	struct HPart { std::vector<int> lobes, slots; std::vector<Pair> pts; double x = 0, y = 0, a = 0, b = 0, axis = 0, area = 0; int posSlot = -1; std::vector<std::vector<int>> chordAlt; };
	struct IHead { int id; double x, y, a, b, axis, area; bool hollow; int region; std::vector<int> stems; int staff = -1; std::vector<HPart> parts; std::vector<std::array<int, 2>> amb; };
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
	// (linia suplimentară prin cap) „Tijele” unei regiuni ale căror capete libere rămân pe POZIȚIA capului (|Δpoz| < 1: nu
	// ajung la poziția vecină) în afara portativului (|poz| ≥ 2.5) nu sunt tije, ci o linie care trece prin cap — o linie
	// suplimentară — dacă ies de o parte și de alta a capului în ordinea u și rămân pe aceeași poziție și între ele (o
	// singură linie, nu un ciot de tijă rupt plus un pinten opus), sau dacă regiunea are și o tijă reală (care părăsește
	// poziția capului). Un braț singur, fără tijă reală alături, rămâne tijă (nu se ghicește).
	// Invariant: poziția discretă pe portativ și ordinea u (orientarea față de portativ), nu unghiuri, lungimi sau grosimi.
	// Strat 3 (relațiile, cadrul portativului); nicio citire ritmică.
	std::unordered_set<int> ledgerArm;
	{
		struct Arm { int stem; double du, p; };
		std::map<int, std::vector<Arm>> armsOf; // regiune → (tijă, u-ul capătului față de cap, poziția capătului)
		for (const auto& cs : core.stems) {
			if (cs.free < 0 || cs.regions.size() != 1) continue;
			const Stroke& s = T.strokes[cs.stroke];
			if (s.ends.size() != 2) continue;
			const auto& F = gN[s.ends[cs.free]];
			const Region& g = core.regions[cs.regions[0]];
			const Prov pr = provAt(g.x, g.y);
			const double pF = staffPosProv(*pr.St, Ucoord(F.x, F.y), F.x * n0[0] + F.y * n0[1]), pR = staffPosProv(*pr.St, Ucoord(g.x, g.y), g.x * n0[0] + g.y * n0[1]);
			if (js::abs(pR) < 2.5 || js::abs(pF - pR) >= 1) continue;
			armsOf[cs.regions[0]].push_back({cs.id, Ucoord(F.x, F.y) - Ucoord(g.x, g.y), pF});
			// (o singură trăsătură prin cap, liberă la ambele capete: celălalt capăt e brațul pereche)
			if (cs.iLo > 0 && cs.iHi < (int)s.nodes.size() - 1) {
				const auto& F2 = gN[s.ends[1 - cs.free]];
				const double p2 = staffPosProv(*pr.St, Ucoord(F2.x, F2.y), F2.x * n0[0] + F2.y * n0[1]);
				if (js::abs(p2 - pR) < 1) armsOf[cs.regions[0]].push_back({cs.id, Ucoord(F2.x, F2.y) - Ucoord(g.x, g.y), p2});
			}
		}
		std::map<int, int> realStems; // regiune → tijele care NU sunt brațe pe poziția capului
		for (const auto& cs : core.stems) for (int rid : cs.regions) {
			bool arm = false;
			const auto f = armsOf.find(rid);
			if (f != armsOf.end()) for (const auto& a : f->second) if (a.stem == cs.id) arm = true;
			if (!arm) realStems[rid]++;
		}
		for (const auto& kv : armsOf) {
			// (o linie prin cap: un braț la stânga și unul la dreapta, și pe aceeași poziție ÎNTRE ELE — același invariant)
			bool line = false;
			for (const auto& a : kv.second) for (const auto& b : kv.second) if (a.du < 0 && b.du > 0 && js::abs(a.p - b.p) < 1) line = true;
			if (line || realStems[kv.first] > 0) for (const auto& a : kv.second) ledgerArm.insert(a.stem);
		}
	}
	// (o tijă pe o parte · sprint MUSCIMA) un cap poartă cel mult o tijă pe o parte (două voci pe un cap: părți opuse, după
	//  normala portativului). O regiune la care ≥ 2 tije își au capătul liber de ACEEAȘI parte nu e cap: diezul (verticalele
	//  lui prin celula centrală), cheia, joncțiunea steagului. Tijele acelea nu se păstrează; cerneala rămâne neexplicată.
	//  Invariantul: incidența tijă–regiune + semnul capătului liber față de regiune pe n0 (decizia §3 din 2026-12-10); nicio
	//  lungime, grosime sau pixel. Generalizează vârful comun (care cere ca regiunea să atingă DOAR capătul candidatului).
	std::unordered_set<int> sameSide;
	std::vector<JV> sideSignals;
	{
		std::map<int, std::vector<std::pair<int, int>>> bySide; // regiune → (tijă, partea capătului liber)
		for (const auto& cs : core.stems) {
			if (ledgerArm.count(cs.id) || cs.free < 0) continue;
			const Stroke& s = T.strokes[cs.stroke];
			if (s.ends.size() != 2) continue;
			const auto& F = gN[s.ends[cs.free]];
			for (int rid : cs.regions) {
				const Region& g = core.regions[rid];
				const double d = (F.x - g.x) * n0[0] + (F.y - g.y) * n0[1];
				bySide[rid].push_back({cs.id, d > 0 ? 1 : d < 0 ? -1 : 0});
			}
		}
		for (const auto& kv : bySide) {
			std::map<int, std::vector<int>> per;
			for (const auto& x : kv.second) if (x.second != 0) per[x.second].push_back(x.first);
			for (const auto& p : per) {
				if (p.second.size() < 2) continue;
				std::vector<int> zs;
				for (int id : p.second) { sameSide.insert(id); zs.push_back(core.stems[id].stroke); }
				sideSignals.push_back(jobj({{"kind", jstr("tije-pe-aceeași-parte")}, {"strokes", jints(zs)}, {"regions", jints({kv.first})}, {"side", jnum(p.first)},
					{"note", jstr("două sau mai multe tije ar pleca din aceeași regiune de aceeași parte (după normala portativului): un cap poartă cel mult o tijă pe o parte — alterație, cheie, joncțiune de steag; tijele nu se păstrează, cerneala rămâne neexplicată")}}));
			}
		}
	}
	// (capul în afara portativului · sprint MUSCIMA) Un cap stă printre liniile portativului lui: în ordinea pe direcția
	//  portativului (cadrul θ), între prima și ultima coloană a liniilor lui (U0 ≤ u ≤ U1, măsurate din cerneala lui). O tijă
	//  ale cărei regiuni de cap stau TOATE înainte de începutul ori după capătul liniilor (bucla acoladei, a parantezei,
	//  cârligul barei finale) nu se păstrează, ca tijele de aceeași parte; cerneala rămâne neexplicată. Semnalul
	//  `cap-în-afara-portativului` {strokes, regions, note}. Ordine și incluziune, nicio distanță.
	for (const auto& cs : core.stems) {
		if (cs.regions.empty() || ledgerArm.count(cs.id) || sameSide.count(cs.id)) continue;
		bool out = true;
		for (int rid : cs.regions) { const Region& g = core.regions[rid]; const Prov pg = provAt(g.x, g.y); if (pg.k < 0 || (pg.U >= pg.St->U0 && pg.U <= pg.St->U1)) out = false; }
		if (!out) continue;
		sameSide.insert(cs.id);
		sideSignals.push_back(jobj({{"kind", jstr("cap-în-afara-portativului")}, {"strokes", jints({cs.stroke})}, {"regions", jints(cs.regions)},
			{"note", jstr("regiunile capului stau înaintea începutului ori după capătul liniilor portativului lor (ordinea pe direcția portativului): nu e cap; tija nu se păstrează, cerneala rămâne neexplicată")}}));
	}
	// (forma bemolului · maratonul #2) O tijă fără grindă, cu o singură regiune — un inel ori o masă cu gaură (hârtie
	//  închisă), regiune pe care n-o mai poartă altă tijă —, al cărei capăt liber stă de partea −n0 a regiunii (tija urcă din
	//  bucla închisă) și a cărei regiune stă ÎNAINTEA tijei pe direcția portativului d0 (bucla pe partea citirii), cu tija
	//  curată (în interiorul ei o ating doar rânduri și trăsăturile buclei), are forma bemolului, nu a unei note: ♭ își
	//  închide bucla la capătul de jos al tijei, pe partea citirii (oglindit ori răsturnat nu mai e ♭); o doime cu tija în sus
	//  își are capul de partea cealaltă (convenția; o doime scrisă invers pierde capul, nu primește o citire falsă — tija din
	//  interiorul unui acord atins de alt cap nu e curată). Tija nu se păstrează, cerneala rămâne neexplicată (ca la tijele
	//  de aceeași parte). Semnalul `formă-de-bemol` {strokes, regions, note}. Invariantul: incidența tijă–regiune–grindă, fața închisă, semnele pe n0 și
	//  pe d0 în cadrul θ (orientarea și ordinea aprobate pentru simboluri, decizia §3 din 2026-12-10); nicio lungime,
	//  grosime, unghi sau pixel. Stratul 3; nicio citire ritmică.
	{
		std::map<int, int> nSt;
		for (const auto& cs : core.stems) if (!ledgerArm.count(cs.id) && !sameSide.count(cs.id)) for (int rid : cs.regions) nSt[rid]++;
		for (const auto& cs : core.stems) {
			if (ledgerArm.count(cs.id) || sameSide.count(cs.id) || cs.free < 0 || cs.regions.size() != 1 || !cs.beams.empty()) continue;
			const int rid = cs.regions[0];
			const Region& g = core.regions[rid];
			if (nSt[rid] != 1 || g.dash || !(g.ring || g.holes > 0)) continue;
			const Stroke& s = T.strokes[cs.stroke];
			if (s.ends.size() != 2) continue;
			const auto &a = gN[s.ends[0]], &b = gN[s.ends[1]], &F = gN[s.ends[cs.free]];
			if (!((F.x - g.x) * n0[0] + (F.y - g.y) * n0[1] < 0)) continue;
			if (!(Ucoord(g.x, g.y) > (Ucoord(a.x, a.y) + Ucoord(b.x, b.y)) / 2)) continue;
			std::unordered_set<int> ringZ;
			for (int e : g.edges.v) ringZ.insert(T.strokeOf[e]);
			bool clean = true;
			for (size_t i = 1; i + 1 < s.nodes.size() && clean; i++) for (int z : T.strokesAt[s.nodes[i]]) if (z != cs.stroke && SG.rowOfStroke[z].staff < 0 && !ringZ.count(z)) { clean = false; break; }
			if (!clean) continue;
			sameSide.insert(cs.id);
			sideSignals.push_back(jobj({{"kind", jstr("formă-de-bemol")}, {"strokes", jints({cs.stroke})}, {"regions", jints(cs.regions)},
				{"note", jstr("tija urcă din singura ei regiune închisă, care stă înaintea ei pe direcția portativului, fără grindă și cu tija curată: forma bemolului; tija nu se păstrează, cerneala rămâne neexplicată")}}));
		}
	}
	// Un cap dincolo de primul spațiu exterior are nevoie de reperul
	// unei linii suplimentare. Nu excludem o grupă, un acord sau o
	// tijă care intră în portativ. Orice urmă concurentă între cap
	// și rândul exterior poate fi reperul, inclusiv un fragment.
	{
		std::map<int, int> owners;
		for (const auto& cs : core.stems) for (int rid : cs.regions) owners[rid]++;
		for (const auto& cs : core.stems) {
			if (ledgerArm.count(cs.id) || sameSide.count(cs.id) || cs.free < 0 || cs.regions.size() != 1 || !cs.beams.empty() || !cs.altBeamCounts.empty()) continue;
			const auto& r = core.regions[cs.regions.front()];
			if (owners[r.id] != 1 || r.dash) continue;
			const auto& s = T.strokes[cs.stroke];
			const auto p = provAt(r.x, r.y);
			const auto& h = gN[s.ends[1 - cs.free]];
			const auto& f = gN[s.ends[cs.free]];
			auto V = [&](double x, double y) { return x * n0[0] + y * n0[1]; };
			const double uh = Ucoord(h.x, h.y), uf = Ucoord(f.x, f.y);
			const double vh = V(h.x, h.y), vf = V(f.x, f.y);
			// O ramură la vârful liber poate aparține unei
			// grinzi sau unui steag. Nu retragem tija în acest caz.
			bool independent = true;
			for (int z : T.strokesAt[f.id]) if (z != cs.stroke && SG.rowOfStroke[z].staff < 0) independent = false;
			const bool flat = f.degree == 1 && r.hasFillAlt && vf < vh && p.U > std::max(uh, uf);
			bool rest = false;
			if (r.mass >= 0 && (r.hasFillAlt || T.g->masses[r.mass].through.empty()) && !r.hollow && vf > vh && vh > p.V && uf < uh) {
				// Brațul întors se termină liber în afara masei.
				for (int n : T.g->masses[r.mass].nodes) for (int z : T.strokesAt[n]) {
					if (z == cs.stroke || SG.rowOfStroke[z].staff >= 0 || core.symStroke[z] >= 0) continue;
					const auto& arm = T.strokes[z];
					if (arm.closed || arm.ends.size() != 2 || !contains(arm.ends, n)) continue;
					const auto& t = gN[arm.ends[arm.ends.front() == n ? 1 : 0]];
					const double ut = Ucoord(t.x, t.y);
					if (t.degree == 1 && t.masses.empty() && uf < ut && ut < std::min(p.U, uh) && V(t.x, t.y) < p.V) rest = true;
				}
			}
			if (independent && (flat || rest) && std::abs(p.pv) <= 2) {
				sameSide.insert(cs.id);
				sideSignals.push_back(jobj({{"kind", jstr(flat ? "buclă-de-alterație" : "întoarcere-de-pauză")}, {"strokes", jints({cs.stroke})}, {"regions", jints(cs.regions)},
					{"note", jstr(flat ? "Buzunar închis cu altă cerneală, pe partea opusă capului unei tije ascendente." : "Braț liber întors peste corpul semnului, deasupra trăsăturii descendente.")}}));
				continue;
			}
			bool anchored = false;
			for (const auto& staff : staves) {
				const double side = staffPosProv(staff, p.U, p.V) < 0 ? -1 : 1;
				auto exterior = [&](double x, double y) {
					return side * staffPosProv(staff, Ucoord(x, y), x*n0[0] + y*n0[1]) > (staff.rows.size() - 1) / 2.0 + 0.5;
				};
				if (!exterior(r.x, r.y)) anchored = true;
				for (int n : s.nodes) if (!exterior(gN[n].x, gN[n].y)) anchored = true;
			}
			if (anchored) continue;
			const auto& row = p.pv < 0 ? p.St->rows.front() : p.St->rows.back();
			const double v = row.a + row.b * p.U;
			const auto& ns = r.mass >= 0 ? T.g->masses[r.mass].nodes : r.nodes;
			for (int n : ns) for (int z : T.strokesAt[n]) if (z != cs.stroke)
				for (int e : T.strokes[z].edges) if (!r.edges.has(e) && (gE[e].a == n || gE[e].b == n)) anchored = true;
			if (anchored) continue;
			for (const auto& z : T.strokes) {
				if (z.id == cs.stroke || SG.rowOfStroke[z.id].staff >= 0) continue;
				for (int e : z.edges) if (!r.edges.has(e)) {
					double lo = js::INF, hi = -js::INF;
					for (const auto& q : gE[e].points) {
						const double b = q[0]*n0[0] + q[1]*n0[1];
						if ((b - v) * (b - p.V) > 0) continue;
						const double u = Ucoord(q[0], q[1]);
						lo = std::min(lo, u); hi = std::max(hi, u);
					}
					if (lo <= p.U && p.U <= hi) anchored = true;
				}
				if (anchored) break;
			}
			if (anchored) continue;
			sameSide.insert(cs.id);
			sideSignals.push_back(jobj({{"kind", jstr("fără-reper-exterior")}, {"strokes", jints({cs.stroke})}, {"regions", jints(cs.regions)},
				{"note", jstr("Semn exterior izolat, fără linie suplimentară observată. Poziția muzicală nu este stabilită.")}}));
		}
	}
	for (const auto& cs : core.stems) {
		if (ledgerArm.count(cs.id) || sameSide.count(cs.id)) continue;
		const Stroke& s = T.strokes[cs.stroke];
		// (capul în cot) capul e muchia de capăt a trăsăturii tijei: tija se termină în nodul cotului
		const lines::GNode* pa0 = &gN[s.ends[0]];
		const lines::GNode* pb0 = &gN[s.ends[1]];
		if (cs.free >= 0 && cs.regions.size() == 1 && cs.iLo == cs.iHi && cs.iLo > 0 && cs.iLo + 1 < (int)s.nodes.size()) {
			bool own = false;
			for (int e : s.edges) if (core.regions[cs.regions[0]].edges.has(e)) own = true;
			if (own) { if (cs.free == 1) pa0 = &gN[s.nodes[cs.iLo]]; else pb0 = &gN[s.nodes[cs.iLo]]; }
		}
		// (colțul grinzii în trăsătura tijei · maratonul #2) Stratul 1 poate trage tija și grinda ei într-o singură trăsătură
		//  (D-2d-11): segmentul tijei se termină în nodul de după care restul trăsăturii, până la capătul liber, stă de-a lungul
		//  portativului (|Δ·d0| ≥ |Δ·n0|: grinda), iar partea dinspre cap până acolo e transversală. Ordinea pe trăsătură și
		//  proiecțiile pe θ / θ + 90°; nicio lungime. Pen Test: tija trasă în grindă dintr-o mișcare rămâne tijă până la colț.
		//  Doar geometria de ieșire a tijei; topologia (capete, grinzi) nu se schimbă.
		int fIdx = cs.free == 1 ? (int)s.nodes.size() - 1 : 0; // indicele capătului liber al segmentului, pe trăsătură
		if (cs.free >= 0 && s.nodes.size() >= 3) {
			const int N = (int)s.nodes.size(), fe = cs.free == 1 ? N - 1 : 0, he = cs.free == 1 ? 0 : N - 1, step = cs.free == 1 ? -1 : 1;
			const auto& F = gN[s.nodes[fe]];
			const auto& Hn = gN[s.nodes[he]];
			int cut = -1;
			for (int j = fe + step; j != he; j += step) {
				const auto& J = gN[s.nodes[j]];
				const double tx = F.x - J.x, ty = F.y - J.y, hx = J.x - Hn.x, hy = J.y - Hn.y;
				const bool along = std::fabs(tx * d0[0] + ty * d0[1]) >= std::fabs(tx * n0[0] + ty * n0[1]);
				const bool trans = std::fabs(hx * n0[0] + hy * n0[1]) > std::fabs(hx * d0[0] + hy * d0[1]);
				if (!along) break;
				if (trans) cut = j;
			}
			if (cut >= 0) { fIdx = cut; if (cs.free == 1) pb0 = &gN[s.nodes[cut]]; else pa0 = &gN[s.nodes[cut]]; }
		}
		// (capul tras în trăsătura tijei · maratonul #2) Capul desenat din aceeași mișcare cu tija: trăsătura intră în cerneala
		//  capului și se termină acolo. Tija se termină în primul nod, venind dinspre capătul liber, care e cerneala regiunilor
		//  ei (nodurile masei, ori ale inelului), dacă de acolo până la capătul dinspre cap TOATE nodurile sunt cerneala lor
		//  (un acord, cu capete despărțite de tijă, nu se scurtează; tija trasă prin cap și ieșită de partea cealaltă nici ea).
		//  Incidența nod–regiune și ordinea pe trăsătură; nicio lungime. Pen Test: tija care curge în cap rămâne tijă până la
		//  marginea capului. Doar geometria de ieșire a tijei (capătul dinspre cap, dacă nu l-a pus cotul).
		if (cs.free >= 0 && !cs.regions.empty() && s.nodes.size() >= 3 && (cs.free == 1 ? pa0 == &gN[s.ends[0]] : pb0 == &gN[s.ends[1]])) {
			std::unordered_set<int> hn;
			for (int rid : cs.regions) {
				const Region& g = core.regions[rid];
				if (g.ring) for (int n : g.nodes) hn.insert(n);
				else if (g.mass >= 0) for (int n : T.g->masses[g.mass].nodes) hn.insert(n);
			}
			const int N = (int)s.nodes.size(), he = cs.free == 1 ? 0 : N - 1, step = cs.free == 1 ? -1 : 1;
			int c = -1;
			for (int j = fIdx; j != he + step; j += step) if (hn.count(s.nodes[j])) { c = j; break; }
			if (c >= 0 && c != he && c != fIdx) {
				bool all = true;
				for (int j = c; j != he + step; j += step) if (!hn.count(s.nodes[j])) { all = false; break; }
				if (all) { if (cs.free == 1) pa0 = &gN[s.nodes[c]]; else pb0 = &gN[s.nodes[c]]; }
			}
		}
		// (tija din punte) lobul capului începe între două noduri: capătul dinspre cap e punctul dat de nucleu (cs.cut)
		lines::GNode cutN;
		if (cs.cut && cs.free >= 0) { cutN = cs.free == 1 ? *pa0 : *pb0; cutN.x = cs.cutX; cutN.y = cs.cutY; if (cs.free == 1) pa0 = &cutN; else pb0 = &cutN; }
		const auto &a = *pa0, &b = *pb0;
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
		beams.push_back(IBeam{B.id, ids.empty() ? -1 : ids[0], ids, p ? p->x : B.start[0], p ? p->y : B.start[1], q ? q->x : B.end[0], q ? q->y : B.end[1], widthOf(B.strokes), B.stems, B.strokes});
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
	// --- D11 (S1-B): capetele lipite se despart DOAR prin incidență — rânduri, tijă —, niciodată prin mărimi ---
	// fanta unui punct față de rândurile portativului k: pe rândul j (în banda unei primitive a lui, aceeași cu care Stratul 1
	// revendică pixelii) → 2·(rândurile de deasupra) + 1; altfel → 2·(rândurile de deasupra). Ordine și incidență, nu distanțe.
	auto slotAt = [&](int k, double x, double y) {
		const GStaff& St = staves[k];
		const double U = x * d0[0] + y * d0[1], V = x * n0[0] + y * n0[1];
		int band = -1;
		for (int j = 0; j < (int)St.rows.size() && band < 0; j++) for (int id : St.rows[j].ids) { auto it = byId.find(id); if (it != byId.end() && lineBand(*it->second, x, y)) { band = j; break; } }
		int c = 0;
		for (int j = 0; j < (int)St.rows.size(); j++) if (j != band && V > St.rows[j].a + St.rows[j].b * U) c++;
		return band >= 0 ? 2 * c + 1 : 2 * c;
	};
	// (fanta → poziția în sistemul provizoriu: rândul c → c − 2; spațiul dintre rândurile c−1 și c → c − 2.5; în afara
	//  portativului fanta nu dă o poziție exactă)
	auto slotPv = [](int s, double& pv) {
		if (s % 2) { pv = (double)((s - 1) / 2) - 2; return true; }
		const int c = s / 2;
		if (c >= 1 && c <= 4) { pv = c - 2.5; return true; }
		return false;
	};
	auto lobeSlots = [&](int k, const lines::GMass& M) { std::vector<int> r; for (const auto& L : M.lobes) r.push_back(slotAt(k, L.x, L.y)); return r; };
	// (fanta corpului unei mase: a discului înscris cel mai mare — lobul cu raza cea mai mare, primul la egalitate; gâturile
	//  mici dintre două capete lipite — lobii mici de la locul atingerii — stau, prin chiar atingerea lor, peste rând)
	auto bodySlot = [&](int k, const lines::GMass& M, int& out) { const lines::GLobe* L0 = nullptr; for (const auto& L : M.lobes) if (!L0 || L.r > L0->r) L0 = &L; if (!L0) return false; out = slotAt(k, L0->x, L0->y); return true; };
	std::unordered_map<int, size_t> keepAt;
	for (size_t i = 0; i < keep.size(); i++) keepAt[keep[i].id] = i;
	// (contactul: o muchie fără primitivă între nodurile a două mase — Stratul 1, B1 — ori un nod al ambelor mase — sprint
	//  MUSCIMA: două capete de acord lipite pe tijă, schelet care pune atingerea într-un nod comun în loc de o muchie; același
	//  fapt de incidență, alt accident al scheletului — e cerneala lor continuă. O masă fără tijă care atinge o masă cu tijă e
	//  în acordul ei DOAR dacă un rând le desparte fantele corpurilor (rânduri diferite sau un rând între ele); aceeași fantă
	//  sau fante vecine — rămâne cum era. Două spații cu rândul dintre ele: și citirea „un cap”.)
	struct CAmb { int ha, hb, slot; };
	std::vector<CAmb> contactAmb;
	if (!staves.empty()) {
		std::unordered_map<int, int> regOfMassB;
		for (const auto& g : core.regions) if (!g.ring) regOfMassB[g.mass] = g.id;
		std::vector<std::array<int, 2>> contacts;
		auto addContact = [&](int ma, int mb) {
			if (ma == mb) return;
			auto ia = regOfMassB.find(ma), ib = regOfMassB.find(mb);
			if (ia != regOfMassB.end() && ib != regOfMassB.end()) contacts.push_back({{ia->second, ib->second}});
		};
		for (const auto& E : gE) {
			if (!E.lineIds.empty()) continue;
			for (int ma : gN[E.a].masses) for (int mb : gN[E.b].masses) addContact(ma, mb);
		}
		for (const auto& N : gN) for (size_t i = 0; i < N.masses.size(); i++) for (size_t j = i + 1; j < N.masses.size(); j++) addContact(N.masses[i], N.masses[j]);
		bool grew = true;
		while (grew) {
			grew = false;
			for (const auto& c : contacts) for (int d = 0; d < 2; d++) {
				const int rs = c[d], rq = c[1 - d]; // rs: masa cu tije; rq: masa fără
				auto hs = headOfRegion.find(rs);
				if (hs == headOfRegion.end() || heads[hs->second].stems.empty()) continue;
				auto hq = headOfRegion.find(rq);
				if (hq != headOfRegion.end() && !heads[hq->second].stems.empty()) continue;
				const Region &gs = core.regions[rs], &gq = core.regions[rq];
				if (gs.holes > 0 || gq.holes > 0) continue;
				const int k = provAt(gs.x, gs.y).k;
				if (k < 0 || provAt(gq.x, gq.y).k != k) continue;
				int a = 0, b = 0;
				if (!bodySlot(k, T.g->masses[gs.mass], a) || !bodySlot(k, T.g->masses[gq.mass], b)) continue;
				const int lo = std::min(a, b), hi = std::max(a, b);
				if (hi - lo < 2) continue;
				const int hsId = hs->second;
				const std::vector<int> sts = heads[hsId].stems;
				const int hqId = headFor(rq).id;
				for (int sid : sts) {
					if (!contains(heads[hqId].stems, sid)) heads[hqId].stems.push_back(sid);
					auto& kh = keep[keepAt[sid]].heads;
					if (!contains(kh, hqId)) kh.push_back(hqId);
				}
				if (lo % 2 == 0 && hi % 2 == 0 && hi - lo == 2) contactAmb.push_back(CAmb{hsId, hqId, lo + 1});
				grew = true;
			}
		}
	}
	// portativul fiecărui cap cu tije (în sistemul provizoriu)
	for (auto& Hh : heads) { if (Hh.stems.empty()) continue; Hh.staff = provAt(Hh.x, Hh.y).k; }
	// (M2 · D-M7) CAPUL DIN GOLUL dintre două portative ale aceluiași sistem: cerneala lui nu atinge niciun rând (niciun nod
	//  comun cu o trăsătură-rând) și TOATE punctele ei stau, în ordinea normalei, după ultimul rând al portativului A și
	//  înaintea primului rând al lui B (A, B consecutive, legate de bare în același sistem). Apartenența nu se citește din
	//  cerneală: scorul metric al lui provAt (|pv| + 4·out) nu se mai folosește pentru el. Citirea dată e A — primul în ordinea
	//  normalei, un reprezentant determinist, nu o alegere muzicală —, iar ambele citiri se expun (portativ-ambiguu). Incidența
	//  tijei sau a grinzii lui cu un portativ NU decide (cross-staff: tija / grinda pot trece în celălalt portativ): rămâne
	//  ambiguu, iar incidența se dă în semnal ca dată.
	std::vector<int> sysPar(staves.size());
	for (size_t k = 0; k < sysPar.size(); k++) sysPar[k] = (int)k;
	auto sysRoot = [&](int k) { while (sysPar[k] != k) { sysPar[k] = sysPar[sysPar[k]]; k = sysPar[k]; } return k; };
	for (const auto& b : core.bars) for (size_t i = 1; i < b.staves.size(); i++) { const int l = sysRoot(b.staves[i]); const int r = sysRoot(b.staves[0]); sysPar[l] = r; }
	std::unordered_map<int, int> gapOf; // cap (intern) → A (citirea dată); B = A + 1
	for (auto& Hh : heads) {
		if (Hh.stems.empty() || staves.size() < 2) continue;
		const Region& g = core.regions[Hh.region];
		// (incidența cu un rând: un nod al cernelii capului e și al unei trăsături-rând)
		bool onRow = false;
		for (int n : g.ring ? g.nodes : T.g->masses[g.mass].nodes) { for (int z : T.strokesAt[n]) if (SG.rowOfStroke[z].staff >= 0) { onRow = true; break; } if (onRow) break; }
		if (onRow) continue;
		const std::vector<Pair> pts = g.ring ? g.points : runPts(g.runs);
		int A = -1;
		bool gap = !pts.empty();
		for (const auto& p : pts) {
			const double U = Ucoord(p[0], p[1]), V = p[0] * n0[0] + p[1] * n0[1];
			int a = -1;
			for (size_t k = 0; k + 1 < staves.size(); k++) {
				const GRow &last = staves[k].rows.back(), &first = staves[k + 1].rows.front();
				if (V > last.a + last.b * U && V < first.a + first.b * U) { a = (int)k; break; }
			}
			if (a < 0 || (A >= 0 && a != A)) { gap = false; break; }
			A = a;
		}
		if (!gap || sysRoot(A) != sysRoot(A + 1)) continue;
		Hh.staff = A;
		gapOf[Hh.id] = A;
	}
	// (de ce parte a drumului unei trăsături stă un punct: ±1; 0 dacă cel mai apropiat punct al drumului e un capăt al lui —
	//  trăsătura nu trece prin dreptul punctului)
	auto polyOf = [&](int z) {
		std::vector<Pair> P;
		const auto& es = T.strokes[z].edges;
		for (size_t i = 0; i < es.size(); i++) {
			const auto& q = gE[es[i]].points;
			if (q.empty()) continue;
			bool rev = false;
			if (!P.empty()) { const Pair& t = P.back(); rev = js::hypot(q.back()[0] - t[0], q.back()[1] - t[1]) < js::hypot(q.front()[0] - t[0], q.front()[1] - t[1]); }
			else if (i + 1 < es.size() && !gE[es[i + 1]].points.empty()) {
				const auto& r = gE[es[i + 1]].points;
				auto dmin = [&](const Pair& p) { return js::min2(js::hypot(p[0] - r.front()[0], p[1] - r.front()[1]), js::hypot(p[0] - r.back()[0], p[1] - r.back()[1])); };
				rev = dmin(q.front()) < dmin(q.back());
			}
			if (rev) for (size_t k = q.size(); k-- > 0;) P.push_back(q[k]);
			else for (const auto& p : q) P.push_back(p);
		}
		return P;
	};
	auto sideOf = [](const std::vector<Pair>& P, double x, double y) {
		if (P.size() < 2) return 0;
		double bd = js::INF, bt = 0;
		size_t bk = 0;
		for (size_t k = 1; k < P.size(); k++) {
			const double ax = P[k - 1][0], ay = P[k - 1][1], dx = P[k][0] - ax, dy = P[k][1] - ay, l2 = dx * dx + dy * dy;
			const double t = l2 > 0 ? js::max2(0, js::min2(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
			const double d = js::hypot(x - ax - t * dx, y - ay - t * dy);
			if (d < bd) { bd = d; bk = k; bt = t; }
		}
		if ((bk == 1 && bt <= 0) || (bk == P.size() - 1 && bt >= 1)) return 0;
		const double cr = (P[bk][0] - P[bk - 1][0]) * (y - P[bk - 1][1]) - (P[bk][1] - P[bk - 1][1]) * (x - P[bk - 1][0]);
		return cr > 0 ? 1 : cr < 0 ? -1 : 0;
	};
	// (despicarea unei mase fără gaură proprie cu mai mulți lobi: lobii se grupează după fantă — aceeași fantă, același cap;
	//  între grupuri, o tăietură doar dacă un rând trece printre ele, dacă sunt pe rânduri diferite sau dacă tija le desparte)
	for (auto& Hh : heads) {
		if (Hh.stems.empty() || Hh.staff < 0) continue;
		const Region& g = core.regions[Hh.region];
		if (g.ring || g.holes > 0) continue;
		const lines::GMass& M = T.g->masses[g.mass];
		if (M.lobes.size() < 2) continue;
		const std::vector<int> ls = lobeSlots(Hh.staff, M);
		std::vector<int> sl;
		for (int v : ls) if (!contains(sl, v)) sl.push_back(v);
		sl = sortedInts(sl);
		if (sl.size() < 2) continue;
		// (o fantă e reprezentată de primul ei lob în ordinea Stratului 1)
		auto repOf = [&](int v) { for (size_t i = 0; i < ls.size(); i++) if (ls[i] == v) return (int)i; return -1; };
		auto stemBetween = [&](int u, int v) {
			const auto &A = M.lobes[repOf(u)], &B = M.lobes[repOf(v)];
			for (int sid : Hh.stems) { const auto P = polyOf(keep[keepAt[sid]].stroke); if (sideOf(P, A.x, A.y) * sideOf(P, B.x, B.y) < 0) return true; }
			return false;
		};
		// (părțile, pe șirurile de fante consecutive)
		std::vector<std::vector<int>> parts;
		std::vector<std::array<int, 2>> amb;
		for (size_t i = 0; i < sl.size();) {
			size_t j = i + 1;
			while (j < sl.size() && sl[j] == sl[j - 1] + 1) j++;
			if (!parts.empty()) {
				// (între două șiruri trece cel puțin un rând; două spații cu rândul dintre ele, fără lob pe rând: și „un cap”)
				const int a = parts.back().back(), b = sl[i];
				if (a % 2 == 0 && b % 2 == 0 && b - a == 2) amb.push_back({{(int)parts.size() - 1, a + 1}});
			}
			const size_t n = j - i;
			if (n == 1) parts.push_back({sl[i]});
			else if (n == 2) {
				// (un rând și spațiul de lângă el: niciun rând între ele — un singur cap, afară de tija care trece printre ele)
				if (stemBetween(sl[i], sl[i + 1])) { parts.push_back({sl[i]}); parts.push_back({sl[i + 1]}); }
				else parts.push_back({sl[i], sl[i + 1]});
			} else if (n == 3) {
				// (talia: grupul din mijloc — rândul dintre două spații sau spațiul dintre două rânduri — nu e un cap, ci locul
				//  unde se ating vecinii lui; tăietura dintre ei e ambiguă: două capete sau un cap în fanta taliei)
				parts.push_back({sl[i]});
				amb.push_back({{(int)parts.size() - 1, sl[i + 1]}});
				parts.push_back({sl[i + 2]});
			} else parts.push_back(std::vector<int>(sl.begin() + (long)i, sl.begin() + (long)j)); // (secunde lipite: amânate, D-S1B)
			i = j;
		}
		if (parts.size() < 2) continue;
		const std::vector<Pair> pts = runPts(g.runs);
		// (talia · sprint MUSCIMA) o tăietură ambiguă se hotărăște din cerneală când masa NU are talie între cele două grupuri de
		//  lobi: două capete lipite se îngustează acolo unde se ating contururile lor (talia), un singur cap — o pată umplută dintr-o
		//  mișcare — nu. Profilul lățimii masei, de-a lungul segmentului dintre centrele celor două grupuri de lobi (un pixel pe
		//  felie, lățimea pe normala segmentului): talie = o felie din interior mai îngustă decât capătul mai îngust cu mai mult de
		//  o grosime de rând (calibrată pe portativ; conturul unei pete trase cu pana nu tremură mai mult de o urmă a penei). Fără
		//  talie: un cap, în fanta dintre grupuri (citirea „un cap” a ambiguității); acordul rămâne alternativa expusă (cap-fără-talie).
		std::vector<char> mergeNext(parts.size(), 0);
		std::vector<int> waistSlot(parts.size(), -1);
		std::vector<std::array<int, 2>> keepAmb;
		{
			auto centre = [&](size_t p, double& cx, double& cy) {
				cx = 0; cy = 0; int n = 0;
				for (size_t l = 0; l < ls.size(); l++) if (contains(parts[p], ls[l])) { cx += M.lobes[l].x; cy += M.lobes[l].y; n++; }
				if (n) { cx /= n; cy /= n; }
				return n > 0;
			};
			const double tol = staves[Hh.staff].thickness;
			for (const auto& a : amb) {
				double ax, ay, bx, by;
				bool waist = true;
				if (centre((size_t)a[0], ax, ay) && centre((size_t)a[0] + 1, bx, by)) {
					const double L = js::hypot(bx - ax, by - ay);
					const int NB = std::max(2, (int)std::lround(L));
					if (L > 0) {
						const double ux = (bx - ax) / L, uy = (by - ay) / L;
						std::vector<double> lo(NB + 1, js::INF), hi(NB + 1, -js::INF);
						for (const auto& q : pts) {
							const double t = ((q[0] - ax) * ux + (q[1] - ay) * uy) / L, sN = -(q[0] - ax) * uy + (q[1] - ay) * ux;
							const long k = std::lround(t * NB);
							if (k < 0 || k > NB) continue;
							lo[k] = js::min2(lo[k], sN); hi[k] = js::max2(hi[k], sN);
						}
						auto wid = [&](int k) { return hi[k] >= lo[k] ? hi[k] - lo[k] + 1 : 0.0; };
						if (wid(0) > 0 && wid(NB) > 0) {
							double mn = js::INF;
							for (int k = 1; k < NB; k++) mn = js::min2(mn, wid(k));
							waist = js::min2(wid(0), wid(NB)) - mn > tol;
						}
					}
				}
				if (waist) keepAmb.push_back(a);
				else { mergeNext[a[0]] = 1; waistSlot[a[0]] = a[1]; }
			}
		}
		// (părțile contopite; indicii ambiguităților rămase, renumerotați)
		std::vector<std::vector<int>> nparts;
		std::vector<int> newIdx(parts.size(), -1), nPosSlot;
		std::vector<std::vector<std::vector<int>>> nAlt;
		for (size_t p = 0; p < parts.size(); p++) {
			if (p > 0 && mergeNext[p - 1]) {
				for (int v : parts[p]) nparts.back().push_back(v);
				nPosSlot.back() = nAlt.back().empty() ? waistSlot[p - 1] : -1;
				if (nAlt.back().empty()) nAlt.back() = {parts[p - 1], parts[p]};
				else nAlt.back().push_back(parts[p]);
			} else { nparts.push_back(parts[p]); nPosSlot.push_back(-1); nAlt.push_back({}); }
			newIdx[p] = (int)nparts.size() - 1;
		}
		std::vector<std::array<int, 2>> amb2;
		for (const auto& a : keepAmb) amb2.push_back({{newIdx[a[0]], a[1]}});
		parts = std::move(nparts);
		amb = std::move(amb2);
		// (pixelii masei, la lobul cel mai apropiat al unei părți — DOAR pentru ieșire: centrul și mărimea fiecărui cap)
		std::vector<HPart> P(parts.size());
		for (size_t p = 0; p < parts.size(); p++) {
			P[p].slots = parts[p]; P[p].posSlot = nPosSlot[p]; P[p].chordAlt = nAlt[p];
			for (size_t l = 0; l < ls.size(); l++) if (contains(parts[p], ls[l])) P[p].lobes.push_back((int)l);
		}
		for (const auto& q : pts) {
			int bp = -1;
			double bd = js::INF;
			for (size_t p = 0; p < P.size(); p++) for (int l : P[p].lobes) { const double d = js::hypot(q[0] - M.lobes[l].x, q[1] - M.lobes[l].y); if (d < bd) { bd = d; bp = (int)p; } }
			if (bp >= 0) P[bp].pts.push_back(q);
		}
		for (auto& Pp : P) {
			Shape sh{M.lobes[Pp.lobes[0]].x, M.lobes[Pp.lobes[0]].y, 0, 0, 0};
			shapeOfPts(Pp.pts, sh);
			Pp.x = sh.cx; Pp.y = sh.cy; Pp.a = sh.a; Pp.b = sh.b; Pp.axis = sh.axis;
			Pp.area = pts.empty() ? 0 : g.area * (double)Pp.pts.size() / (double)pts.size();
		}
		Hh.parts = std::move(P);
		Hh.amb = std::move(amb);
	}
	// (M2 · D-M7) tija ale cărei capete sunt TOATE în același gol ia citirea dată a capetelor (A), nu scorul metric de la
	//  mijlocul ei: evenimentul Stratului 4 stă pe portativul capului; cealaltă citire e în semnal
	for (size_t i = 0; i < keep.size(); i++) {
		auto& st = keep[i];
		int a = -1;
		bool all = !st.heads.empty();
		for (int hid : st.heads) { auto it = gapOf.find(hid); if (it == gapOf.end() || (a >= 0 && it->second != a)) { all = false; break; } a = it->second; }
		if (!all) continue;
		st.staff = a; st.S = staves[a].S; st.len = core.stems[st.id].pos.back() / st.S; // (după id: `keep` sare brațele liniilor suplimentare)
	}
	// --- 5. SENSUL PORTATIVULUI: votul vine din carantină (alterații, bemoli); fără ea e 0 ⇒ regula implicită (D-C1) ---
	const int vote = 0;
	const int sign = d0[0] > 1e-9 || (js::abs(d0[0]) <= 1e-9 && d0[1] > 0) ? 1 : -1;
	// (cerneala rândurilor din imagine · mandatul §7) grosimea cernelii unui rând în dreptul lui U, pe normala portativului, în
	//  unitățile grafului (0 = gol în linie): de la cerneala cea mai apropiată de curba rândului (cel mult o grosime de linie
	//  depărtare), cât ține cerneala de o parte și de alta, cel mult S; mediana ei pe tot rândul e grosimea liniei, măsurată.
	//  Folosită de grinda pe linie (mai jos) și de poarta pintenului (G.unexplained).
	const double stp = std::min(R.fx, R.fy);
	auto inkUV = [&](double Uq, double Vq) {
		if (!R.model) return false;
		const lines::InkModel& IM = *R.model;
		const double x = Uq * d0[0] + Vq * n0[0], y = Uq * d0[1] + Vq * n0[1];
		const long X = std::lround((x + 0.5) / R.fx - 0.5), Y = std::lround((y + 0.5) / R.fy - 0.5);
		return X >= 0 && Y >= 0 && X < IM.W - 2 && Y < IM.H - 2 && IM.m[(size_t)(Y + 1) * IM.W + X + 1] != 0;
	};
	auto runIv = [&](const GStaff& St, const GRow& r, double Uq, double& lo, double& hi) {
		const double V = r.a + r.b * Uq, t = js::max2(stp, St.thickness);
		const int tolN = (int)std::ceil(t / stp);
		double v0 = 0;
		bool found = false;
		for (int k = 0; k <= tolN && !found; k++) for (int sg : {1, -1}) {
			if (k == 0 && sg < 0) continue;
			if (inkUV(Uq, V + sg * k * stp)) { v0 = V + sg * k * stp; found = true; break; }
		}
		if (!found) return false;
		int l = 0, h = 0;
		while ((h - l) * stp < St.S && inkUV(Uq, v0 + (l - 1) * stp)) l--;
		while ((h - l) * stp < St.S && inkUV(Uq, v0 + (h + 1) * stp)) h++;
		lo = v0 + l * stp; hi = v0 + h * stp;
		return true;
	};
	auto runAt = [&](const GStaff& St, const GRow& r, double Uq) { double lo, hi; return runIv(St, r, Uq, lo, hi) ? hi - lo + stp : 0.0; };
	auto medianOf = [](std::vector<double> v) { std::sort(v.begin(), v.end()); return v.empty() ? 0.0 : v[v.size() / 2]; };
	std::map<std::pair<int, int>, double> rowMed;
	auto rowMedian = [&](int k, int j) {
		auto it = rowMed.find({k, j});
		if (it == rowMed.end()) {
			const GStaff& St = staves[k];
			std::vector<double> v;
			for (double u = St.U0; u <= St.U1; u += stp) { const double q = runAt(St, St.rows[j], u); if (q > 0) v.push_back(q); }
			it = rowMed.emplace(std::make_pair(k, j), medianOf(v)).first;
		}
		return it->second;
	};
	// (grinda culcată pe linie · maratonul #2) O grindă trasă exact pe o linie de portativ e absorbită de rând (Stratul 2), iar
	//  tijele ei au vârful liber pe linie: pasul 5 nu vede bucata de grindă, P2b / 6b expun doar ambiguitatea (`grindă-ambiguă`).
	//  Imaginea o arată: două tije finale cu cap, VECINE pe rând (ordinea vârfurilor de-a lungul rândului), fiecare cu vârful
	//  liber în cerneala rândului (în fâșia de cerneală care trece prin rând în dreptul lui, cu toleranța unei grosimi de linie),
	//  iar între ele cerneala rândului e continuă (niciun gol) și are mediana grosimii de cel puțin DOUĂ ori grosimea liniei
	//  (mediana aceleiași măsuri pe tot rândul — același raport ca la poarta pintenului); intervalul măsurat lasă de fiecare
	//  parte o pătrime de S (o jumătate de treaptă), cerneala tijei care intră în rând. Atunci rândul poartă o grindă între
	//  ele: un obiect grindă de la un vârf la celălalt (lanțurile de vecini dau aceeași grindă), un nivel pe fiecare tijă, iar
	//  tijele ies din `grindă-ambiguă` (imaginea a hotărât citirea „grindă pe linie”). Doar tije fără grinzi din pasul 5 (o
	//  grindă liberă plus una pe linie la aceeași tijă ar cere numărarea nivelurilor, nehotărâtă aici). Pe V1 raportul e
	//  bimodal: perechile cu grindă MuNG au ≥ 2,5, celelalte < 1,5 (54 / 54 față de 16 / 969). Pen Test: o grindă trasă cu o
	//  peniță subțire exact pe linie nu se vede (rămâne ambiguă, ca înainte); niciun prag în pixeli, nicio lungime, rotația
	//  prin cadrul θ (d0, n0); mărimi: grosimea liniei măsurată pe rând, S (mandatul §7). Stratul 3.
	std::unordered_set<int> rowBeamStems; // tijele (ids) legate de o grindă pe linie
	if (R.model) {
		struct Tip { int i; double U; };
		std::map<std::pair<int, int>, std::vector<Tip>> onRow;
		for (size_t i = 0; i < keep.size(); i++) {
			const auto& st = keep[i];
			if (st.headEnd < 0 || st.heads.empty() || !st.beams.empty() || st.staff < 0 || st.staff >= (int)staves.size()) continue;
			const GStaff& St = staves[st.staff];
			if (St.rows.empty() || !(St.S > 0)) continue;
			const double fx = st.headEnd == 0 ? st.x2 : st.x1, fy = st.headEnd == 0 ? st.y2 : st.y1;
			const double U = fx * d0[0] + fy * d0[1], V = fx * n0[0] + fy * n0[1];
			int j = 0;
			for (int q = 1; q < (int)St.rows.size(); q++) if (js::abs(St.rows[q].a + St.rows[q].b * U - V) < js::abs(St.rows[j].a + St.rows[j].b * U - V)) j = q;
			double lo, hi;
			if (!runIv(St, St.rows[j], U, lo, hi)) continue;
			const double t = js::max2(stp, St.thickness);
			if (!(V >= lo - t && V <= hi + t)) continue;
			onRow[{st.staff, j}].push_back(Tip{(int)i, U});
		}
		std::map<int, int> rowBeamOf; // indicele în keep → grinda pe linie
		for (auto& kv : onRow) {
			auto& v = kv.second;
			std::sort(v.begin(), v.end(), [](const Tip& a, const Tip& b) { return a.U < b.U; });
			const GStaff& St = staves[kv.first.first];
			const GRow& r = St.rows[kv.first.second];
			const double m = rowMedian(kv.first.first, kv.first.second);
			if (!(m > 0)) continue;
			for (size_t q = 0; q + 1 < v.size(); q++) {
				const double u0 = v[q].U + St.S / 4, u1 = v[q + 1].U - St.S / 4;
				if (!(u1 > u0)) continue;
				std::vector<double> w;
				bool gap = false;
				for (double u = u0; u <= u1; u += stp) { const double q2 = runAt(St, r, u); if (!(q2 > 0)) { gap = true; break; } w.push_back(q2); }
				const double wm = medianOf(w);
				if (gap || w.empty() || !(wm >= 2 * m)) continue;
				auto &A = keep[v[q].i], &B = keep[v[q + 1].i];
				int bid;
				auto ia = rowBeamOf.find(v[q].i);
				if (ia != rowBeamOf.end()) bid = ia->second;
				else {
					bid = (int)beams.size();
					const double ax = A.headEnd == 0 ? A.x2 : A.x1, ay = A.headEnd == 0 ? A.y2 : A.y1;
					beams.push_back(IBeam{bid, -1, {}, ax, ay, ax, ay, 0, {A.id}, {}});
					A.beams.push_back(bid); A.beamCount += 1;
					rowBeamOf[v[q].i] = bid;
				}
				IBeam& Bm = beams[bid];
				Bm.x2 = B.headEnd == 0 ? B.x2 : B.x1; Bm.y2 = B.headEnd == 0 ? B.y2 : B.y1;
				Bm.thickness = js::max2(Bm.thickness, wm);
				Bm.stems.push_back(B.id);
				B.beams.push_back(bid); B.beamCount += 1;
				rowBeamOf[v[q + 1].i] = bid;
			}
		}
		for (const auto& kv : rowBeamOf) {
			auto& st = keep[kv.first];
			st.altBeamCounts.erase(std::remove(st.altBeamCounts.begin(), st.altBeamCounts.end(), st.beamCount), st.altBeamCounts.end());
			rowBeamStems.insert(st.id);
		}
	}
	// (tija sub grindă · maratonul #2) O tijă cu cap și fără grindă al cărei vârf liber cade în deschiderea unei grinzi —
	// pe θ strict între două tije ale ei de pe același portativ, toate cu vârful liber de aceeași parte a capului ca ea, iar
	// grinda trece dincolo de vârf (pe normală: cap, vârf, grindă) — are a doua citire: în grupa grinzii (tija oprită
	// înainte de grindă), cu numărul de grinzi al celei mai mici dintre tijele vecine ale grinzii (≥ 1). Semnal
	// `grindă-ambiguă` („sub grindă” / „fără grindă”): Stratul 4 nu afirmă citirea fără grindă decât dacă ecuația o
	// alege. Pe V1 (cu interiorul rândului) 25 din 25 de tije potrivite cu MuNG sunt în grindă, iar 11 tije false (litere,
	// alterații) primesc și ele doar ambiguitatea — de aceea e o variabilă, nu o legătură. Fără ea, bucățile liniei care
	// atingeau vârful tijei (neexplicate, regula a2) erau singura gardă: cu interiorul rândului (măsurat înainte de poarta
	// urmei de simbol din `staffimg.cpp`) două măsuri W-05 afirmau o grupă citită greșit.
	// Pen Test: o tijă grăbită se poate opri înainte de grinda ei fără să iasă din grupă; ordinea pe θ și pe normală
	// rezistă oricărei peniței. Invariantul: ordinea (nicio lungime, nicio distanță). Stratul 3.
	std::vector<JV> ubSignals;
	{
		auto tipOf = [&](const IStem& st, double& U, double& V, double& Vh) {
			const double fx = st.headEnd == 0 ? st.x2 : st.x1, fy = st.headEnd == 0 ? st.y2 : st.y1, hx = st.headEnd == 0 ? st.x1 : st.x2, hy = st.headEnd == 0 ? st.y1 : st.y2;
			U = fx * d0[0] + fy * d0[1]; V = fx * n0[0] + fy * n0[1]; Vh = hx * n0[0] + hy * n0[1];
		};
		std::unordered_map<int, size_t> idx;
		for (size_t i = 0; i < keep.size(); i++) idx[keep[i].id] = i;
		for (auto& st : keep) {
			if (st.headEnd < 0 || st.heads.empty() || !st.beams.empty() || !st.altBeamCounts.empty() || st.staff < 0) continue;
			double U, V, Vh;
			tipOf(st, U, V, Vh);
			const double sg = V > Vh ? 1 : -1;
			for (const auto& B : beams) {
				int cl = -1, cr = -1;
				double ul = -js::INF, ur = js::INF;
				bool side = true;
				int n = 0;
				for (int sid : B.stems) {
					auto it = idx.find(sid);
					if (it == idx.end()) continue;
					const IStem& o = keep[it->second];
					if (o.staff != st.staff || o.headEnd < 0) continue;
					double Uo, Vo, Vho;
					tipOf(o, Uo, Vo, Vho);
					if ((Vo > Vho ? 1 : -1) != sg) side = false;
					n++;
					if (Uo < U && Uo > ul) { ul = Uo; cl = o.beamCount; }
					if (Uo > U && Uo < ur) { ur = Uo; cr = o.beamCount; }
				}
				if (n < 2 || !side || cl < 0 || cr < 0) continue;
				const double ua = B.x1 * d0[0] + B.y1 * d0[1], ub = B.x2 * d0[0] + B.y2 * d0[1];
				if (!(std::min(ua, ub) <= U && U <= std::max(ua, ub)) || ua == ub) continue;
				const double va = B.x1 * n0[0] + B.y1 * n0[1], vb = B.x2 * n0[0] + B.y2 * n0[1], bv = va + (vb - va) * (U - ua) / (ub - ua);
				if (!((bv - V) * sg >= 0)) continue;
				const int c = std::max(1, std::min(cl, cr));
				st.altBeamCounts.push_back(c);
				ubSignals.push_back(jobj({{"kind", jstr("grindă-ambiguă")}, {"stems", jints(std::vector<int>{st.id})}, {"readings", jstrs({"sub grindă", "fără grindă"})}, {"note", jstr("vârful liber al tijei cade în deschiderea unei grinzi, de aceeași parte, înaintea ei")}}));
				break;
			}
		}
	}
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

	// Inel fără tijă. Unicul rând incident trece prin deschidere
	// doar dacă sunt fețe interioare de ambele părți. În prezența
	// altor tije între bare cerem traversare și contur fără ramuri.
	std::map<int, double> soloPos;
	if (!staves.empty()) for (const auto& r : core.regions) {
		if (!r.ring || r.frame || r.dash || headOfRegion.count(r.id) || r.nodes.empty()) continue;
		const int k = provAt(r.x, r.y).k;
		if (k < 0) continue;
		double lo = staves[k].U0, hi = staves[k].U1;
		const double u = Ucoord(r.x, r.y);
		int left = -1, right = -1;
		for (const auto& b : barlines) if (contains(b.staves, k)) {
			if (b.U < u && b.U >= lo) { lo = b.U; left = b.id; }
			if (b.U > u && b.U <= hi) { hi = b.U; right = b.id; }
		}
		if (!(lo < u && u < hi) || (left < 0 && right < 0)) continue;
		bool busy = false;
		for (const auto& st : finalStems) if (st.staff == k && lo < st.U && st.U < hi) busy = true;
		ISet rows, other;
		bool mass = false, foreign = false;
		for (int n : r.nodes) {
			if (!gN[n].masses.empty()) mass = true;
			for (int z : T.strokesAt[n]) {
				const auto& row = SG.rowOfStroke[z];
				if (row.staff >= 0) {
					if (row.staff != k) foreign = true;
					else rows.add(row.row);
					continue;
				}
				if (core.symStroke[z] >= 0) foreign = true;
				for (int e : T.strokes[z].edges) if (!r.edges.has(e) && (gE[e].a == n || gE[e].b == n)) other.add(z);
			}
		}
		if (foreign || mass || rows.size() != 1 || other.size() > 1 || r.nodes.size() != r.edges.v.size()) continue;
		const int row = rows.v.front();
		const auto& rule = staves[k].rows[row];
		// Paritatea traversărilor până la centrul feței. Muchiile pot
		// fi enumerate în orice ordine. Închidem capetele la noduri.
		auto inside = [&](double x, double y) {
			bool in = false;
			auto cross = [&](double ax, double ay, double bx, double by) {
				if ((ay > y) != (by > y) && ax + (y - ay) * (bx - ax) / (by - ay) > x) in = !in;
			};
			for (int id : r.edges.v) {
				const auto& e = gE[id];
				if (e.points.empty()) return false;
				const auto& a = gN[e.a]; const auto& b = gN[e.b];
				const auto& p = e.points.front(); const auto& q = e.points.back();
				const bool forward = std::hypot(a.x - p[0], a.y - p[1]) <= std::hypot(a.x - q[0], a.y - q[1]);
				const auto& start = forward ? a : b;
				const auto& finish = forward ? b : a;
				cross(start.x, start.y, p[0], p[1]);
				for (size_t j = 1; j < e.points.size(); j++) cross(e.points[j-1][0], e.points[j-1][1], e.points[j][0], e.points[j][1]);
				cross(q[0], q[1], finish.x, finish.y);
			}
			return in;
		};
		bool above = false, below = false;
		for (const auto& face : T.g->faces) {
			const double a = Ucoord(face.x, face.y), b = face.x * n0[0] + face.y * n0[1];
			bool shared = false;
			for (int e : face.edges) if (r.edges.has(e)) shared = true;
			if (!shared || !inside(face.x, face.y)) continue;
			if (b < rule.a + rule.b * a) above = true;
			else below = true;
		}
		if (!above && !below) continue;
		if (busy && (other.size() || !above || !below)) continue;
		for (int z : other.v) if (core.stemInk[z] || core.symStroke[z] >= 0) foreign = true;
		if (foreign) continue;
		auto& h = headFor(r.id);
		h.staff = k;
		usedHead.insert(h.id);
		soloPos[r.id] = row - 2 + (above && below ? 0 : above ? -0.5 : 0.5);
		sideSignals.push_back(jobj({{"kind", jstr("inel-liber")}, {"regions", jints({r.id})}, {"note", jstr("Contur închis pe un rând, fără tijă atribuită. Durată necitită.")}}));
	}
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
	auto posOfPts = [&](const IHead& Hh, const Proj& q, const std::vector<Pair>& pts) {
		const double proj = js::round(2 * q.v) / 2;
		const Region& g = core.regions[Hh.region];
		const GStaff& St = staves[Hh.staff];
		if (g.contactStaff >= 0 && g.contactStaff == Hh.staff) return sign * (g.contactStep * 0.5 - 2);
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
	auto posOf = [&](const IHead& Hh, const Proj& q) { const Region& g = core.regions[Hh.region]; return posOfPts(Hh, q, g.ring ? g.points : runPts(g.runs)); };

	// capete: numerotare finală (doar cele legate de tije păstrate); o masă despicată (D11) dă câte un cap pentru fiecare parte
	std::unordered_map<int, std::vector<int>> headMap;
	// (M2 · D-M7) citirea cealaltă a capului din gol: poziția față de portativul B (aceeași regulă posOf, alt portativ)
	std::unordered_map<int, double> gapAltPos; // cap de ieșire → poziția lui față de B
	// întinderea în ordinea u a cernelii fiecărui cap de ieșire, pe portativul lui (punctul de augmentare stă STRICT la
	// dreapta ei — ordinea, nu o distanță)
	std::unordered_map<int, std::pair<double, double>> headUx;
	auto uExtent = [&](const std::vector<Pair>& pts, int staffId) {
		std::pair<double, double> r{js::INF, -js::INF};
		for (const auto& p : pts) { const double u = project(p[0], p[1], staffId).u; r.first = js::min2(r.first, u); r.second = js::max2(r.second, u); }
		return r;
	};
	auto altPosOf = [&](const IHead& Hh, double x, double y, const std::vector<Pair>* pts) {
		IHead Hb = Hh;
		Hb.staff = gapOf.at(Hh.id) + 1;
		const Proj q = project(x, y, Hb.staff);
		return pts ? posOfPts(Hb, q, *pts) : posOf(Hb, q);
	};
	for (const auto& Hh : heads) {
		if (!usedHead.count(Hh.id)) continue;
		const double S = staves[Hh.staff].S;
		const Region& g = core.regions[Hh.region];
		const bool inGap = gapOf.count(Hh.id) > 0;
		if (Hh.parts.empty()) {
			const Proj q = project(Hh.x, Hh.y, Hh.staff);
			OHead h;
			h.id = (int)G.heads.size(); h.x = Hh.x; h.y = Hh.y; h.staff = Hh.staff; h.u = q.u; h.v = q.v; h.pos = soloPos.count(Hh.region) ? sign * soloPos.at(Hh.region) : posOf(Hh, q); h.hollow = Hh.hollow;
			if (inGap) gapAltPos[h.id] = altPosOf(Hh, Hh.x, Hh.y, nullptr);
			h.area = js::orv(Hh.area, 0) / (S * S); h.size0 = 2 * Hh.a / S; h.size1 = 2 * Hh.b / S; h.axis = Hh.axis; h.split = false;
			h.hasFillAlt = g.hasFillAlt; h.altFaces = g.pockets;
			headUx[h.id] = uExtent(g.ring ? g.points : runPts(g.runs), Hh.staff);
			headMap[Hh.id].push_back(h.id);
			G.heads.push_back(std::move(h));
			continue;
		}
		for (const auto& Pp : Hh.parts) {
			const Proj q = project(Pp.x, Pp.y, Hh.staff);
			double pv = 0;
			OHead h;
			h.id = (int)G.heads.size(); h.x = Pp.x; h.y = Pp.y; h.staff = Hh.staff; h.u = q.u; h.v = q.v; h.hollow = Hh.hollow;
			// (poziția părții: fanta lobilor ei; o parte cu mai multe fante sau în afara portativului — din cerneala ei; partea
			//  contopită fără talie — fanta dintre grupurile ei)
			h.pos = Pp.posSlot >= 0 && slotPv(Pp.posSlot, pv) ? sign * pv : Pp.slots.size() == 1 && slotPv(Pp.slots[0], pv) ? sign * pv : posOfPts(Hh, q, Pp.pts);
			if (inGap) gapAltPos[h.id] = altPosOf(Hh, Pp.x, Pp.y, &Pp.pts);
			h.area = Pp.area / (S * S); h.size0 = 2 * Pp.a / S; h.size1 = 2 * Pp.b / S; h.axis = Pp.axis; h.split = Hh.parts.size() > 1;
			h.hasFillAlt = g.hasFillAlt; h.altFaces = g.pockets;
			headUx[h.id] = uExtent(Pp.pts, Hh.staff);
			headMap[Hh.id].push_back(h.id);
			G.heads.push_back(std::move(h));
		}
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
			for (int hid : hm->second) {
				OHead& h = G.heads[hid];
				o.heads.push_back(h.id);
				if (!contains(h.stems, st.id)) h.stems.push_back(st.id);
				G.headStem.push_back(OHeadStem{st.id, h.id, h.u < uS, he < 0 ? 0 : he == top ? 1 : 2, h.hollow, h.v, h.pos, h.split});
			}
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
		if (s) h.duration = h.hollow ? 2 : 1 / std::ldexp(1.0, k);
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

	// --- 12. GRUPELE și COLOANELE (M2; D-M4) — numai incidența bară–portativ și ORDINEA barelor pe fiecare portativ (u) ---
	// grupele: mulțimile distincte de portative pe care le leagă aceeași bară, cu barele lor (în ordinea u pe primul portativ)
	std::vector<JV> colSignals;
	{
		std::map<std::vector<int>, std::vector<std::pair<double, int>>> bySet;
		for (const auto& b : G.barlines) {
			std::vector<int> ks = sortedInts(b.staves);
			double u0 = 0;
			for (const auto& ku : b.u) if (ku.first == ks[0]) u0 = ku.second;
			bySet[ks].emplace_back(u0, b.id);
		}
		std::vector<std::pair<int, std::vector<int>>> order; // (sistem, portative) în ordinea sistemelor, apoi a mulțimilor
		for (const auto& kv : bySet) order.emplace_back(G.staves[kv.first[0]].system, kv.first);
		std::stable_sort(order.begin(), order.end(), [](const auto& p, const auto& q) { return p.first < q.first; });
		for (const auto& o : order) {
			auto bars = bySet[o.second];
			std::stable_sort(bars.begin(), bars.end());
			std::vector<int> ids;
			for (const auto& x : bars) ids.push_back(x.second);
			G.groups.push_back(jobj({{"id", jnum((double)G.groups.size())}, {"system", jnum(o.first)}, {"staves", jints(o.second)}, {"bars", jints(ids)}}));
		}
	}
	// (capătul portativului: toate cele 5 rânduri ale lui k își au CAPĂTUL pe bara b — nodul de capăt al unei bucăți a rândului
	//  e un nod al trăsăturii barei sau stă pe o masă atinsă de ea; incidență, nicio distanță)
	auto edgeBar = [&](int b, int k) {
		const Stroke& z = T.strokes[G.barlines[b].stroke];
		std::unordered_set<int> zn(z.nodes.begin(), z.nodes.end()), zm;
		for (int n : z.nodes) for (int mm : gN[n].masses) zm.insert(mm);
		std::array<bool, 5> ends{{false, false, false, false, false}};
		for (size_t r = 0; r < T.strokes.size(); r++) {
			const RowRef& Rr = SG.rowOfStroke[r];
			if (Rr.staff != k || T.strokes[r].closed) continue;
			for (int n : T.strokes[r].ends) {
				bool on = zn.count(n) > 0;
				for (int mm : gN[n].masses) if (zm.count(mm)) on = true;
				if (on) ends[Rr.row] = true;
			}
		}
		for (bool e : ends) if (!e) return false;
		return true;
	};
	// șirul barelor fiecărui portativ, în ordinea u (egalitate: id)
	std::vector<std::vector<int>> barSeq(staves.size());
	for (size_t k = 0; k < staves.size(); k++) {
		std::vector<std::pair<double, int>> us;
		for (const auto& b : G.barlines) for (const auto& ku : b.u) if (ku.first == (int)k) us.emplace_back(ku.second, b.id);
		std::stable_sort(us.begin(), us.end());
		for (const auto& x : us) barSeq[k].push_back(x.second);
	}
	// (B) GRANIȚA COMPUSĂ (M2): două bare cu ACEEAȘI mulțime de portative, vecine în ordinea barelor pe fiecare dintre ele, între
	//     care nu stă NICIO altă cerneală — trăsătură, masă sau rest 2f —, sunt o singură graniță de coloană (bara dublă, bara
	//     finală, paranteza lipită de bara inițială). „Între” e numai ORDINE: de partea fiecărei bare spre cealaltă (drumul ei,
	//     prelungit pe segmentele de capăt) și, pe normală, între rândul dinspre ele al portativelor vecine (ultimul rând al celui
	//     de deasupra, primul al celui de dedesubt); nu contează cât de aproape sunt barele, nici grosimea lor. Excluse: cele două
	//     bare, rândurile și cerneala de încrucișare atinsă numai de ele. Unitatea (lanțul) se exportă; măsurile rămân ale
	//     Stratului 4 (M3).
	// (de ce parte a drumului stă un punct, cu drumul prelungit pe segmentele de capăt: ±1; 0 doar pe drum)
	auto sideExt = [](const std::vector<Pair>& P, double x, double y) {
		double bd = js::INF;
		size_t bk = 0;
		for (size_t k = 1; k < P.size(); k++) {
			const double ax = P[k - 1][0], ay = P[k - 1][1], dx = P[k][0] - ax, dy = P[k][1] - ay, l2 = dx * dx + dy * dy;
			if (!(l2 > 0)) continue;
			const double t = js::max2(0, js::min2(1, ((x - ax) * dx + (y - ay) * dy) / l2));
			const double d = js::hypot(x - ax - t * dx, y - ay - t * dy);
			if (d < bd) { bd = d; bk = k; }
		}
		if (!bk) return 0;
		const double cr = (P[bk][0] - P[bk - 1][0]) * (y - P[bk - 1][1]) - (P[bk][1] - P[bk - 1][1]) * (x - P[bk - 1][0]);
		return cr > 0 ? 1 : cr < 0 ? -1 : 0;
	};
	auto emptyBetween = [&](int b1, int b2, const std::vector<int>& S) {
		const OBar &B1 = G.barlines[b1], &B2 = G.barlines[b2];
		const int z1 = B1.stroke, z2 = B2.stroke;
		const std::vector<Pair> P1 = polyOf(z1), P2 = polyOf(z2);
		const int s12 = sideExt(P1, (B2.x1 + B2.x2) / 2, (B2.y1 + B2.y2) / 2), s21 = sideExt(P2, (B1.x1 + B1.x2) / 2, (B1.y1 + B1.y2) / 2);
		if (!s12 || !s21) return false; // (ordinea nu se poate stabili: nimic dovedit)
		const int kTop = S.front(), kBot = S.back();
		// (cerneala de PE rândul dinspre ele al unui portativ vecin — în banda primitivelor lui, aceeași cu care Stratul 1
		//  revendică pixelii — e a acelui portativ, nu a golului)
		auto onRow = [&](int k, int j, double x, double y) {
			auto it = rowBandLines.find(k * 16 + j);
			if (it != rowBandLines.end()) for (const auto* L : it->second) if (lineBand(*L, x, y)) return true;
			return false;
		};
		auto inRegion = [&](double x, double y) {
			if (sideExt(P1, x, y) != s12 || sideExt(P2, x, y) != s21) return false;
			const double U = Ucoord(x, y), V = x * n0[0] + y * n0[1];
			if (kTop > 0) { const GRow& r = staves[kTop - 1].rows.back(); if (!(V > r.a + r.b * U) || onRow(kTop - 1, 4, x, y)) return false; }
			if (kBot + 1 < (int)staves.size()) { const GRow& r = staves[kBot + 1].rows.front(); if (!(V < r.a + r.b * U) || onRow(kBot + 1, 0, x, y)) return false; }
			return true;
		};
		auto own = [&](int z) { return z == z1 || z == z2 || SG.rowOfStroke[z].staff >= 0; };
		auto ownNode = [&](int n) { for (int z : T.strokesAt[n]) if (!own(z)) return false; return true; };
		auto crossing = [&](int m) { const auto& M = T.g->masses[m]; if (M.nodes.empty()) return false; for (int n : M.nodes) if (!ownNode(n)) return false; return true; };
		for (const auto& s : T.strokes) {
			if (own(s.id)) continue;
			for (int e : s.edges) for (const auto& q : gE[e].points) if (inRegion(q[0], q[1])) return false;
			for (int n : s.nodes) if (inRegion(gN[n].x, gN[n].y)) return false;
		}
		for (size_t m = 0; m < T.g->masses.size(); m++) {
			if (crossing((int)m)) continue;
			for (const auto& r : T.g->masses[m].runs) for (double x = js::round(r[1]); x <= js::round(r[2]); x++) if (inRegion(x, r[0])) return false;
		}
		for (const auto& Rz : R.graph.residual) {
			const auto& t = Rz.touches;
			bool mine = !(t.edges.empty() && t.nodes.empty() && t.masses.empty());
			for (int e : t.edges) if (!own(T.strokeOf[e])) mine = false;
			for (int n : t.nodes) if (!ownNode(n)) mine = false;
			for (int m : t.masses) if (!crossing(m)) mine = false;
			if (mine) continue;
			const auto& b = Rz.box;
			for (const auto& p : {Pair{{b[0], b[1]}}, Pair{{b[2], b[1]}}, Pair{{b[0], b[3]}}, Pair{{b[2], b[3]}}, Pair{{(b[0] + b[2]) / 2, (b[1] + b[3]) / 2}}}) if (inRegion(p[0], p[1])) return false;
		}
		return true;
	};
	// (lanțurile: b → bara următoare a aceleiași granițe compuse; cheia unei unități = prima ei bară în ordinea u)
	std::vector<int> nextIn(G.barlines.size(), -1), prevIn(G.barlines.size(), -1);
	for (const auto& b1 : G.barlines) {
		const std::vector<int> S = sortedInts(b1.staves);
		const auto& q0 = barSeq[S[0]];
		const auto it = std::find(q0.begin(), q0.end(), b1.id);
		if (it == q0.end() || it + 1 == q0.end()) continue;
		const int b2 = *(it + 1);
		if (sortedInts(G.barlines[b2].staves) != S) continue;
		bool adj = true;
		for (int k : S) { const auto& q = barSeq[k]; const auto i1 = std::find(q.begin(), q.end(), b1.id); if (i1 == q.end() || i1 + 1 == q.end() || *(i1 + 1) != b2) adj = false; }
		if (adj && emptyBetween(b1.id, b2, S)) { nextIn[b1.id] = b2; prevIn[b2] = b1.id; }
	}
	std::vector<int> unitKey(G.barlines.size(), -1);
	std::map<int, std::vector<int>> unitBars; // cheie → barele unității, în ordinea u
	for (const auto& b : G.barlines) {
		if (prevIn[b.id] >= 0) continue;
		for (int x = b.id; x >= 0; x = nextIn[x]) { unitKey[x] = b.id; unitBars[b.id].push_back(x); }
	}
	auto firstBar = [&](int key) { return unitBars.at(key).front(); };
	auto lastBar = [&](int key) { return unitBars.at(key).back(); };
	{
		// (granițele compuse, în ordinea sistemelor și a lui u pe primul lor portativ)
		std::vector<std::pair<std::pair<int, double>, int>> list;
		for (const auto& kv : unitBars) {
			if (kv.second.size() < 2) continue;
			const int k0 = sortedInts(G.barlines[kv.first].staves)[0];
			double u0 = 0;
			for (const auto& ku : G.barlines[kv.first].u) if (ku.first == k0) u0 = ku.second;
			list.push_back({{G.staves[k0].system, u0}, kv.first});
		}
		std::stable_sort(list.begin(), list.end(), [](const auto& p, const auto& q) { return p.first < q.first; });
		for (const auto& e : list) {
			const int key = e.second;
			const std::vector<int> S = sortedInts(G.barlines[key].staves);
			const std::vector<int>& bars = unitBars.at(key);
			G.compound.push_back(jobj({{"id", jnum((double)G.compound.size())}, {"system", jnum(e.first.first)}, {"staves", jints(S)}, {"bars", jints(bars)}}));
			// (A) bară-sau-paranteză: granița compusă stă la marginea portativelor ei (prima sau ultima unitate pe fiecare),
			//     rândurile se termină pe bara EXTERIOARĂ (edgeBar), iar trăsătura ei are ambele capete LIBERE (nicio altă
			//     trăsătură, nicio masă în nodul de capăt) dincolo de rândurile de margine (prima și ultima atingere de-a lungul
			//     ei sunt rânduri). Depășirea NU e un criteriu de identitate (o bară trasă în grabă depășește liniile): e doar
			//     declanșatorul expunerii; bara rămâne în ieșire, cu ambele citiri numite.
			bool atStart = true, atEnd = true;
			for (int k : S) { if (unitKey[barSeq[k].front()] != key) atStart = false; if (unitKey[barSeq[k].back()] != key) atEnd = false; }
			if (!atStart && !atEnd) continue;
			const int outer = atStart ? bars.front() : bars.back();
			bool edge = true;
			for (int k : S) if (!edgeBar(outer, k)) edge = false;
			if (!edge) continue;
			const int z = G.barlines[outer].stroke;
			const Stroke& s = T.strokes[z];
			if (s.closed || s.ends.size() != 2) continue;
			bool free = true;
			for (int n : s.ends) { if (!gN[n].masses.empty()) free = false; for (int y : T.strokesAt[n]) if (y != z) free = false; }
			std::vector<int> tq;
			for (int n : s.nodes) for (int y : T.strokesAt[n]) if (y != z && (tq.empty() || tq.back() != y)) tq.push_back(y);
			if (!free || tq.empty() || SG.rowOfStroke[tq.front()].staff < 0 || SG.rowOfStroke[tq.back()].staff < 0) continue;
			colSignals.push_back(jobj({{"kind", jstr("bară-sau-paranteză")}, {"barlines", jints({outer})}, {"compound", jints(bars)}, {"staves", jints(S)}, {"system", jnum(e.first.first)},
				{"edge", jstr(atStart ? "început" : "sfârșit")}, {"readings", jstrs({"bară", "paranteză"})},
				{"note", jstr("graniță compusă la marginea portativelor: rândurile se termină pe transversala exterioară, iar ea continuă liberă dincolo de rândurile de margine — o bară (bara dublă) sau o paranteză; cerneala nu decide, depășirea nu e un criteriu de identitate")}}));
		}
	}
	// coloanele, per sistem, pe UNITĂȚI de graniță (o bară sau o graniță compusă): ANCORELE = unitățile incidente TUTUROR
	// portativelor sistemului (granița dovedită prin cerneală). Ancorele împart șirul de unități al fiecărui portativ în
	// segmente (și cele deschise, de la margini); într-un segment, unitățile PROPRII ale portativelor se aliniază prin ordine —
	// a i-a cu a i-a — DOAR când numărul lor e același pe toate portativele (granițe „aliniere-prin-ordine”); un segment
	// deschis, doar dacă e și închis prin cerneală (rândurile fiecărui portativ se termină pe bara lui exterioară); altfel
	// segmentul se expune (coloane-nealiniate) și nu dă coloane. Măsura unei coloane pe un portativ: de la ULTIMA bară a unității
	// din stânga la PRIMA bară a unității din dreapta; „between” = ancorele segmentului (null = segment deschis). Nicio distanță.
	{
		JV nul;
		auto unitsJV = [&](const std::vector<int>& keys) { std::vector<JV> a; for (int key : keys) a.push_back(jints(unitBars.at(key))); return jarr(a); };
		auto barsOf = [&](const std::vector<int>& keys) { std::vector<int> a; for (int key : keys) for (int b : unitBars.at(key)) a.push_back(b); return a; };
		for (const auto& sys : G.systems) {
			const std::vector<int>& K = sys.staves;
			// șirul unităților fiecărui portativ, în ordinea u
			std::vector<std::vector<int>> seq(K.size());
			for (size_t i = 0; i < K.size(); i++) for (int b : barSeq[K[i]]) if (unitKey[b] == b) seq[i].push_back(b);
			auto isAnchor = [&](int key) { for (int k : K) if (!contains(G.barlines[key].staves, k)) return false; return true; };
			// ordinea ancorelor trebuie să fie aceeași pe toate portativele (altfel: contradicție expusă, nicio coloană)
			std::vector<int> anc;
			for (int b : seq[0]) if (isAnchor(b)) anc.push_back(b);
			bool same = true;
			for (size_t i = 1; i < K.size() && same; i++) { std::vector<int> a; for (int b : seq[i]) if (isAnchor(b)) a.push_back(b); if (a != anc) same = false; }
			if (!same) {
				colSignals.push_back(jobj({{"kind", jstr("coloane-nealiniate")}, {"system", jnum(sys.id)}, {"between", jarr({nul, nul})}, {"bars", jarr({})}, {"reason", jstr("ancore-în-altă-ordine")},
					{"note", jstr("barele comune ale sistemului nu stau în aceeași ordine pe toate portativele: coloanele nu se pot forma")}}));
				continue;
			}
			// granițele, în ordine; o ruptură (segment nealiniat) desparte granițele dintre care nu se face coloană
			struct Bd { bool ink = false, brk = false; std::vector<int> units; int segL = -1, segR = -1; };
			std::vector<Bd> bds;
			const size_t m = anc.size();
			for (size_t j = 0; j <= m; j++) {
				const int aL = j > 0 ? anc[j - 1] : -1, aR = j < m ? anc[j] : -1;
				// unitățile proprii din segment, pe fiecare portativ (strict între ancore, în ordinea u)
				std::vector<std::vector<int>> own(K.size());
				for (size_t i = 0; i < K.size(); i++) {
					bool in = aL < 0;
					for (int b : seq[i]) {
						if (b == aL) { in = true; continue; }
						if (b == aR) break;
						if (in && !isAnchor(b)) own[i].push_back(b);
					}
				}
				bool eq = true;
				for (size_t i = 1; i < K.size(); i++) if (own[i].size() != own[0].size()) eq = false;
				// (un segment DESCHIS — fără ancoră de o parte — se aliniază doar dacă e închis prin cerneală pe fiecare portativ:
				//  rândurile lui se termină pe bara exterioară a ultimei / încep pe a primei lui unități proprii; altfel nimic nu
				//  dovedește că portativele se termină împreună, iar numărarea ar putea împerechea bare străine)
				bool closed = true;
				if (eq && !own[0].empty()) for (size_t i = 0; i < K.size(); i++) {
					if (aR < 0 && !edgeBar(lastBar(own[i].back()), K[i])) closed = false;
					if (aL < 0 && !edgeBar(firstBar(own[i].front()), K[i])) closed = false;
				}
				if (eq && closed) for (size_t n = 0; n < own[0].size(); n++) {
					Bd d; d.segL = aL; d.segR = aR;
					for (size_t i = 0; i < K.size(); i++) d.units.push_back(own[i][n]);
					bds.push_back(d);
				} else {
					std::vector<JV> per;
					for (size_t i = 0; i < K.size(); i++) per.push_back(jobj({{"staff", jnum(K[i])}, {"bars", jints(barsOf(own[i]))}, {"units", unitsJV(own[i])}}));
					colSignals.push_back(jobj({{"kind", jstr("coloane-nealiniate")}, {"system", jnum(sys.id)}, {"between", jarr({aL < 0 ? nul : jnum(lastBar(aL)), aR < 0 ? nul : jnum(firstBar(aR))})}, {"bars", jarr(per)},
						{"reason", jstr(eq ? "segment-deschis" : "număr-diferit")},
						{"note", jstr(eq ? "segment fără bară comună de o parte, iar rândurile unui portativ nu se termină pe bara lui de margine: măsurile nu se aliniază prin ordine (nu se ghicește)"
							: "între aceleași bare comune, portativele au un număr diferit de granițe proprii: măsurile nu se aliniază prin ordine (nu se ghicește)")}}));
					Bd d; d.brk = true; bds.push_back(d);
				}
				if (j < m) { Bd d; d.ink = true; d.segL = aR; d.segR = aR; d.units.assign(K.size(), aR); bds.push_back(d); }
			}
			// coloanele: perechile de granițe consecutive fără ruptură între ele
			int index = 0;
			for (size_t i = 0; i + 1 < bds.size(); i++) {
				const Bd &L = bds[i], &Rb = bds[i + 1];
				if (L.brk || Rb.brk) continue;
				// (segmentul coloanei: al graniței proprii, dacă are una; între două ancore — ele)
				const int sL = !L.ink ? L.segL : !Rb.ink ? Rb.segL : L.units[0], sR = !L.ink ? L.segR : !Rb.ink ? Rb.segR : Rb.units[0];
				std::vector<JV> ms;
				for (size_t k = 0; k < K.size(); k++) ms.push_back(jobj({{"staff", jnum(K[k])}, {"bars", jints({lastBar(L.units[k]), firstBar(Rb.units[k])})}}));
				const char* pL = L.ink ? "cerneală" : "aliniere-prin-ordine";
				const char* pR = Rb.ink ? "cerneală" : "aliniere-prin-ordine";
				G.columns.push_back(jobj({{"id", jnum((double)G.columns.size())}, {"system", jnum(sys.id)}, {"index", jnum(index++)},
					{"alignment", jstr(L.ink && Rb.ink ? "cerneală" : "aliniere-prin-ordine")}, {"proof", jarr({jstr(pL), jstr(pR)})},
					{"between", jarr({sL < 0 ? nul : jnum(lastBar(sL)), sR < 0 ? nul : jnum(firstBar(sR))})}, {"measures", jarr(ms)}}));
			}
		}
	}

	// (RBAR, runda F8d, aprobat 2026-12-11) inelul-cap închis de cerneala unei bare: un inel folosit drept cap, a cărui latură
	// împarte muchii cu o trăsătură pe care pasul 7 o citește ca bară de măsură — aceeași cerneală e perete de cap și bară
	// (incidență, fără metrică). Semnalul `inel-cu-bară` numește capul și tijele lui; Stratul 4 nu dă citire de durată
	// evenimentului (contradicția e expusă, nu rezolvată).
	{
		std::unordered_set<int> barStroke;
		for (const auto& b : core.bars) barStroke.insert(b.stroke);
		if (!barStroke.empty()) for (const auto& Hh : heads) {
			if (!usedHead.count(Hh.id)) continue;
			const Region& g = core.regions[Hh.region];
			if (!g.ring) continue;
			bool hit = false;
			for (int e : g.edges.v) if (e < (int)T.strokeOf.size() && barStroke.count(T.strokeOf[e])) { hit = true; break; }
			if (hit) posSignals.push_back(jobj({{"kind", jstr("inel-cu-bară")}, {"regions", jints({Hh.region})}, {"note", jstr("latura inelului-cap împarte cerneala cu o bară de măsură: aceeași cerneală e perete de cap și bară")}}));
		}
	}
	// --- semnalele nucleului — ambiguitățile expuse — și contradicțiile de umplere și de poziție, cu id-urile de ieșire
	// (în JS stau pe măsura primei tije numite; măsurile sunt ale carantinei, deci aici stau într-o listă) ---
	std::unordered_map<int, std::vector<int>> headOfRegionOut;
	for (const auto& Hh : heads) { auto hm = headMap.find(Hh.id); if (hm != headMap.end()) headOfRegionOut[Hh.region] = hm->second; }
	for (auto& sg : posSignals) {
		std::vector<int> st;
		for (int r : jintsOf(*sg.get("regions"))) { auto it = headOfRegionOut.find(r); if (it != headOfRegionOut.end()) for (int hid : it->second) for (int id : G.heads[hid].stems) if (!contains(st, id)) st.push_back(id); }
		jset(sg, "stems", jints(st));
	}
	std::vector<const JV*> all;
	for (const auto& sg : core.signals) all.push_back(&sg);
	for (const auto& sg : fillSignals) all.push_back(&sg);
	for (const auto& sg : posSignals) all.push_back(&sg);
	for (const auto& sg : sideSignals) all.push_back(&sg);
	for (const auto& sg : ubSignals) all.push_back(&sg);
	for (const JV* sg : all) {
		std::vector<int> ids;
		const bool gAmb = sg->get("kind")->s == "grindă-ambiguă";
		if (const JV* st = sg->get("stems")) for (int id : jintsOf(*st)) if (stemById.count(id) && !(gAmb && rowBeamStems.count(id))) ids.push_back(id);
		// grindă-ambiguă e o variabilă a Stratului 4 peste tijele ei; dacă NICIUNA nu e în graful de ieșire (toate erau brațe
		// ale unei linii suplimentare prin cap, `ledgerArm`), variabila nu numește niciun obiect și nu se emite (ca în JS:
		// semnalul fără tijă rămasă nu are măsură). Cerneala brațelor rămâne în G.unexplained (sau linie-suplimentară).
		// Invariant: apartenența la mulțimea tijelor de ieșire; nicio metrică. Strat 3 (contractul L3 → L4, neschimbat).
		// (grinda pe linie · maratonul #2) tijele pe care imaginea a hotărât grinda culcată pe linie ies din variabilă: citirea
		// lor e dată (un nivel în plus), iar celelalte tije ale semnalului rămân ambigue.
		if (ids.empty() && sg->get("kind")->s == "grindă-ambiguă") continue;
		JV out = *sg;
		jset(out, "stems", jints(ids));
		if (const JV* rs = sg->get("regions")) {
			std::vector<int> hs;
			for (int r : jintsOf(*rs)) { auto it = headOfRegionOut.find(r); if (it != headOfRegionOut.end()) for (int hid : it->second) hs.push_back(hid); }
			jset(out, "heads", jints(hs));
			jdel(out, "regions");
		}
		G.signals.push_back(out);
	}
	// D11 (S1-B): capul-sau-acordul — o tăietură ambiguă a unei mase despicate sau un contact ambiguu: aceeași cerneală e
	// două capete (citirea dată) sau un singur cap în fanta dintre ele (alternatives); ambele citiri expuse, niciuna aleasă
	auto ambSignal = [&](const std::vector<int>& hs, int slot) {
		std::vector<int> st;
		for (int hid : hs) for (int id : G.heads[hid].stems) if (!contains(st, id)) st.push_back(id);
		double pv = 0;
		slotPv(slot, pv);
		G.signals.push_back(jobj({{"kind", jstr("cap-sau-acord")}, {"heads", jints(hs)}, {"stems", jints(st)}, {"readings", jstrs({"acord", "un cap"})},
			{"alternatives", jarr({jobj({{"reading", jstr("un cap")}, {"pos", jarr({jnum(sign * pv)})}})})},
			{"note", jstr(slot % 2 ? "capete în spațiile de o parte și de alta a unui rând care trece printre ele: un acord sau un singur cap pe rând" : "capete pe două rânduri vecine, lipite în spațiul dintre ele: un acord sau un singur cap în spațiu")}}));
	};
	for (const auto& Hh : heads) {
		if (Hh.amb.empty()) continue;
		auto hm = headMap.find(Hh.id);
		if (hm == headMap.end()) continue;
		for (const auto& a : Hh.amb) ambSignal({hm->second[a[0]], hm->second[a[0] + 1]}, a[1]);
	}
	// (talia) capul fără talie: citirea dată „un cap”, alternativa „acord” cu pozițiile grupurilor de lobi (fanta unui grup cu
	//  o singură fantă; altfel fără poziție)
	for (const auto& Hh : heads) {
		auto hm = headMap.find(Hh.id);
		if (hm == headMap.end() || hm->second.size() != Hh.parts.size()) continue;
		for (size_t p = 0; p < Hh.parts.size(); p++) {
			const auto& Pp = Hh.parts[p];
			if (Pp.chordAlt.empty()) continue;
			const int hid = hm->second[p];
			std::vector<JV> ps;
			for (const auto& grp : Pp.chordAlt) { double pv = 0; if (grp.size() == 1 && slotPv(grp[0], pv)) ps.push_back(jnum(sign * pv)); }
			G.signals.push_back(jobj({{"kind", jstr("cap-fără-talie")}, {"heads", jints({hid})}, {"stems", jints(G.heads[hid].stems)}, {"readings", jstrs({"un cap", "acord"})},
				{"alternatives", jarr({jobj({{"reading", jstr("acord")}, {"pos", jarr(ps)}})})},
				{"note", jstr("masa cu lobi în fante diferite nu are talie între ei (nicio felie nu e mai îngustă decât capătul mai îngust cu mai mult de o grosime de rând): un singur cap; acordul cu capete lipite rămâne alternativa")}}));
		}
	}
	for (const auto& c : contactAmb) {
		auto ha = headMap.find(c.ha), hb = headMap.find(c.hb);
		if (ha != headMap.end() && hb != headMap.end()) ambSignal({ha->second[0], hb->second[0]}, c.slot);
	}
	// (M2 · D-M7) portativ-ambiguu: capul din golul dintre două portative ale aceluiași sistem — citirea dată (A, primul în
	// ordinea normalei) și cealaltă (B, cu poziția față de B), niciuna aleasă. Incidența tijelor lui cu rândurile unui
	// portativ și grinzile lor sunt date, NU criterii: o tijă sau o grindă care trece în alt portativ e tocmai forma
	// notației cross-staff, deci nu decide apartenența capului.
	std::unordered_map<int, const OBeam*> beamById;
	for (const auto& b : G.beams) beamById[b.id] = &b;
	for (const auto& Hh : heads) {
		auto ga = gapOf.find(Hh.id);
		auto hm = headMap.find(Hh.id);
		if (ga == gapOf.end() || hm == headMap.end()) continue;
		const int A = ga->second, B = A + 1;
		std::vector<int> st, bs, bst;
		std::set<std::pair<int, int>> rows;
		std::vector<JV> posA, posB;
		for (int hid : hm->second) {
			posA.push_back(jnum(G.heads[hid].pos));
			posB.push_back(jnum(gapAltPos.at(hid)));
			for (int id : G.heads[hid].stems) if (!contains(st, id)) st.push_back(id);
		}
		for (int id : st) {
			const OStem& s = *stemById.at(id);
			for (int n : T.strokes[keep[keepAt.at(id)].stroke].nodes) for (int z : T.strokesAt[n]) if (SG.rowOfStroke[z].staff >= 0) rows.insert({SG.rowOfStroke[z].staff, SG.rowOfStroke[z].row});
			for (int b : s.beams) {
				addU(bs, b);
				auto bi = beamById.find(b);
				if (bi != beamById.end()) for (int o : bi->second->stems) if (!contains(st, o)) addU(bst, o);
			}
		}
		std::vector<JV> rj;
		for (const auto& r : rows) rj.push_back(jints({r.first, r.second}));
		G.signals.push_back(jobj({{"kind", jstr("portativ-ambiguu")}, {"heads", jints(hm->second)}, {"stems", jints(sortedInts(st))}, {"staves", jints({A, B})},
			{"readings", jarr({jstr("portativul " + std::to_string(A)), jstr("portativul " + std::to_string(B))})},
			{"alternatives", jarr({jobj({{"reading", jstr("portativul " + std::to_string(B))}, {"staff", jnum(B)}, {"pos", jarr(posB)}})})},
			{"given", jobj({{"staff", jnum(A)}, {"pos", jarr(posA)}})},
			{"incidence", jobj({{"rows", jarr(rj)}, {"beams", jints(sortedInts(bs))}, {"beamStems", jints(sortedInts(bst))}})},
			{"note", jstr("capul e în golul dintre două portative ale aceluiași sistem și nu atinge niciun rând: apartenența nu se citește din cerneală; incidența tijei sau a grinzii cu un portativ nu o decide (cross-staff)")}}));
	}
	// (M2 · D-M4) segmentele în care coloanele nu se aliniază prin ordine
	for (auto& sg : colSignals) G.signals.push_back(std::move(sg));
	// (2f) hărțile contextului (obiectele ieșirii, cu id-urile lor), apoi portativul și măsura fiecărui element
	for (size_t z = 0; z < SG.rowOfStroke.size(); z++) if (SG.rowOfStroke[z].staff >= 0) rowOfZ[(int)z] = {{SG.rowOfStroke[z].staff, SG.rowOfStroke[z].row}};
	for (const auto& st : finalStems) addU(stemOfZ[st.stroke], st.id);
	for (const auto& b : G.beams) for (int z : b.strokes) addU(beamOfZ[z], b.id);
	for (const auto& b : G.barlines) addU(barOfZ[b.stroke], b.id);
	for (const auto& Hh : heads) {
		auto hm = headMap.find(Hh.id);
		if (hm == headMap.end()) continue;
		const Region& g = core.regions[Hh.region];
		if (g.ring) { for (int e : g.edges.v) for (int hid : hm->second) addU(headOfE[e], hid); }
		else for (int hid : hm->second) addU(headOfM[g.mass], hid);
	}
	std::unordered_map<int, std::vector<int>> stavesOfBeam;
	for (const auto& b : G.beams) for (int sid : b.stems) { auto it = stemById.find(sid); if (it != stemById.end()) addU(stavesOfBeam[b.id], it->second->staff); }
	std::set<std::pair<std::string, int>> outOfBand2f; // (kind, id) ale elementelor puse pe portativ prin ordine, nu prin incluziune
	const auto where2f = [&](const std::array<double, 4>& box, const JV& tc, JV& o) {
		// portativul: prin incidență (rândurile, capetele, tijele, barele, grinzile atinse) …
		std::vector<int> st;
		for (const auto& r : tc.get("rows")->a) addU(st, (int)r.a[0].n);
		for (int h : jintsOf(*tc.get("heads"))) addU(st, G.heads[h].staff);
		for (int s : jintsOf(*tc.get("stems"))) { auto it = stemById.find(s); if (it != stemById.end()) addU(st, it->second->staff); }
		const double cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
		// bara unui sistem (mai multe portative) nu dă toate portativele ei: elementul ia, dintre ele, portativul în a cărui
		// bandă stă centrul cutiei, altfel vecinii lui în ordinea pe normală (un legato tras între portativele 3 și 4 care
		// atinge bara sistemului nu e al portativului 0)
		for (int b : jintsOf(*tc.get("barlines"))) {
			const auto& K = G.barlines[b].staves;
			if (K.size() <= 1) { for (int k : K) addU(st, k); continue; }
			const double U = cx * d0[0] + cy * d0[1], V = cx * n0[0] + cy * n0[1];
			int in = -1, lo = -1, hi = -1;
			double vLo = -js::INF, vHi = js::INF;
			for (int k : K) {
				const GStaff& S = staves[k];
				const GRow &r0 = S.rows.front(), &r4 = S.rows.back();
				const double a = r0.a + r0.b * U, c = r4.a + r4.b * U, bMin = js::min2(a, c), bMax = js::max2(a, c);
				if (bMin <= V && V <= bMax) in = k;
				if (bMax < V && bMax > vLo) { vLo = bMax; lo = k; }
				if (bMin > V && bMin < vHi) { vHi = bMin; hi = k; }
			}
			if (in >= 0) addU(st, in);
			else { if (lo >= 0) addU(st, lo); if (hi >= 0) addU(st, hi); }
		}
		for (int b : jintsOf(*tc.get("beams"))) for (int k : stavesOfBeam[b]) addU(st, k);
		// … altfel prin incluziune: centrul cutiei între rândurile de margine (ordinea V) și în [U0, U1]
		if (st.empty()) for (size_t k = 0; k < staves.size(); k++) {
			const GStaff& S = staves[k];
			const double U = cx * d0[0] + cy * d0[1], V = cx * n0[0] + cy * n0[1];
			const GRow &r0 = S.rows.front(), &r4 = S.rows.back();
			if (U >= S.U0 && U <= S.U1 && (V - (r0.a + r0.b * U)) * (V - (r4.a + r4.b * U)) < 0) addU(st, (int)k);
		}
		// … altfel prin ORDINE pe normală (gaura 2, 2026-12-18): în afara benzii fiecărui portativ care îl acoperă în u,
		// elementul aparține portativului vecin în ordinea pe normală — dincolo de primul: primul; dincolo de ultimul: ultimul;
		// între două portative consecutive: amândurora (apartenența nu se citește din cerneală). Nicio distanță, niciun prag:
		// o notă pe linii suplimentare, o pauză ori o grindă trase oricât de departe de portativ rămân de aceeași parte a lui.
		if (st.empty()) {
			const double U = cx * d0[0] + cy * d0[1], V = cx * n0[0] + cy * n0[1];
			int lo = -1, hi = -1; // portativul vecin de partea V mică, de partea V mare
			double vLo = -js::INF, vHi = js::INF;
			for (size_t k = 0; k < staves.size(); k++) {
				const GStaff& S = staves[k];
				if (U < S.U0 || U > S.U1) continue;
				const GRow &r0 = S.rows.front(), &r4 = S.rows.back();
				const double a = r0.a + r0.b * U, b = r4.a + r4.b * U, bMin = js::min2(a, b), bMax = js::max2(a, b);
				if (bMax <= V && bMax > vLo) { vLo = bMax; lo = (int)k; }
				if (bMin >= V && bMin < vHi) { vHi = bMin; hi = (int)k; }
			}
			if (lo >= 0) addU(st, lo);
			if (hi >= 0) addU(st, hi);
			if (!st.empty()) { const JV* kd = o.get("kind"); outOfBand2f.insert({kd && kd->kind == JV::Str ? kd->s : std::string(), (int)o.get("id")->n}); }
		}
		st = sortedInts(st);
		// măsura: barele portativului de o parte și de alta a intervalului u al cutiei; cele dinăuntru sunt traversate
		std::vector<JV> ms;
		JV nul;
		for (int k : st) {
			double uMin = js::INF, uMax = -js::INF;
			for (const auto& c : {Pair{{box[0], box[1]}}, Pair{{box[2], box[1]}}, Pair{{box[0], box[3]}}, Pair{{box[2], box[3]}}}) {
				const double u = project(c[0], c[1], k).u;
				uMin = js::min2(uMin, u); uMax = js::max2(uMax, u);
			}
			int left = -1, right = -1;
			double lu = -js::INF, ru = js::INF;
			std::vector<int> cross;
			for (const auto& b : G.barlines) for (const auto& ku : b.u) {
				if (ku.first != k) continue;
				const double u = ku.second;
				if (u <= uMin && u > lu) { lu = u; left = b.id; }
				if (u >= uMax && u < ru) { ru = u; right = b.id; }
				if (u > uMin && u < uMax) cross.push_back(b.id);
			}
			ms.push_back(jobj({{"staff", jnum(k)}, {"bars", jarr({left < 0 ? nul : jnum(left), right < 0 ? nul : jnum(right)})}, {"crosses", jints(sortedInts(cross))}}));
		}
		jset(o, "staves", jints(st));
		jset(o, "measures", jarr(ms));
	};
	emit2f(where2f);
	// (2f · partea 2) TRĂSĂTURILE și MASELE pe care nucleul NU le clasifică — nici rând de portativ, nici tijă, grindă, bară,
	// inelul unui cap sau masa unui cap —, fiecare cu ce atinge (aceleași hărți ca mai sus), portativul și măsura ei, și
	// contactul cu fiecare tijă finală: nodul comun e capătul LIBER al trăsăturii tijei, capătul ei dinspre CAP, un nod
	// interior al trăsăturii (CORP), ori un capăt al unei tije fără sens hotărât (NEDECIS). Numai apartenență și incidență
	// (capetele trăsăturii și sensul tijei, din noteCore); nicio mărime, nicio durată, niciun verdict.
	{
		std::unordered_map<int, const CoreStem*> coreOfZ;
		for (const auto& cs : core.stems) coreOfZ[cs.stroke] = &cs;
		std::unordered_set<int> ringE;
		for (const auto& kv : headOfE) ringE.insert(kv.first);
		using Contact = std::pair<int, const char*>; // (tija, locul)
		auto rawContacts = [&](const std::vector<int>& nodes) {
			std::vector<Contact> out;
			for (const auto& st : finalStems) {
				const auto it = coreOfZ.find(st.stroke);
				if (it == coreOfZ.end()) continue;
				const CoreStem& cs = *it->second;
				const Stroke& se = T.strokes[st.stroke];
				for (int n : se.nodes) {
					if (!contains(nodes, n)) continue;
					const bool end = se.ends.size() == 2 && (n == se.ends[0] || n == se.ends[1]);
					out.push_back({st.id, !end ? "corp" : cs.free < 0 ? "nedecis" : n == se.ends[cs.free] ? "liber" : "cap"});
				}
			}
			return out;
		};
		auto contactsJV = [](const std::vector<Contact>& cs) {
			std::vector<JV> out;
			for (const auto& c : cs) out.push_back(jobj({{"stem", jnum(c.first)}, {"at", jstr(c.second)}}));
			return out;
		};
		auto contacts = [&](const std::vector<int>& nodes) { return contactsJV(rawContacts(nodes)); };
		struct UZ { int z; JV o; std::vector<Contact> sc; std::vector<int> heads; };
		std::vector<UZ> uz;
		std::unordered_set<int> nonStemZ; // (b6) trăsăturile tijelor scoase: de aceeași parte, brațele liniei suplimentare
		for (const auto& cs : core.stems) if (sameSide.count(cs.id) || ledgerArm.count(cs.id)) nonStemZ.insert(cs.stroke);
		for (size_t z = 0; z < T.strokes.size(); z++) {
			const int zi = (int)z;
			if (rowOfZ.count(zi) || stemOfZ.count(zi) || beamOfZ.count(zi) || barOfZ.count(zi)) continue;
			if (z < core.symStroke.size() && core.symStroke[z] >= 0) continue; // (simbolurile) cerneala unei chei e explicată
			bool ring = false;
			for (int e : T.strokes[z].edges) if (ringE.count(e)) ring = true;
			if (ring) continue;
			std::vector<int> li;
			std::array<double, 4> bx{{js::INF, js::INF, -js::INF, -js::INF}};
			for (int e : T.strokes[z].edges) {
				for (int id : gE[e].lineIds) if (!contains(li, id)) li.push_back(id);
				for (const auto& q : gE[e].points) { bx[0] = js::min2(bx[0], q[0]); bx[1] = js::min2(bx[1], q[1]); bx[2] = js::max2(bx[2], q[0]); bx[3] = js::max2(bx[3], q[1]); }
			}
			lines::GTouch t; t.nodes = T.strokes[z].nodes;
			const JV tc = touchJV(t);
			JV o = jobj({{"id", jnum(zi)}, {"kind", jstr("trăsătură")}, {"lineIds", jints(sortedInts(li))}, {"edges", jints(T.strokes[z].edges)},
				{"box", jarr({jnum(bx[0]), jnum(bx[1]), jnum(bx[2]), jnum(bx[3])})}});
			where2f(bx, tc, o);
			jset(o, "touches", tc);
			std::vector<Contact> sc = rawContacts(T.strokes[z].nodes);
			jset(o, "stemContacts", jarr(contactsJV(sc)));
			// (b6 · sprint MUSCIMA) un candidat de tijă rămas neexplicat — nu scară, nu vârf comun, nu una dintre tijele de
			// aceeași parte și nu brațul unei linii suplimentare prin cap: poate fi tija unei note necitite
			if (z < core.stemInk.size() && core.stemInk[z] && !nonStemZ.count(zi)) jset(o, "class", jstr("candidat-tijă"));
			uz.push_back(UZ{zi, std::move(o), std::move(sc), jintsOf(*tc.get("heads"))});
		}
		// (linia suplimentară, Strat 3) O trăsătură neclasificată e LINIE SUPLIMENTARĂ a unui cap H dacă:
		//   (0) e un arc deschis (două capete; nu închisă) și nu atinge nicio tijă la capătul LIBER ori la unul NEDECIS
		//       (acolo stau grinzile și steagurile, nu liniile suplimentare);
		//   (a) toată cerneala ei e dincolo de rândul de margine, de partea lui H (|poz| ≥ 2.5, ca la Pasul 1);
		//   (b) rămâne pe o singură poziție: max − min al pozițiilor < 1 (nu ajunge la poziția liniei vecine, ca la Pasul 1);
		//   (c) stă între portativ și H, sau trece prin H — prin legătura care o leagă de H, fiecare cu ordinea ei:
		//       · PRIN CAP: atinge H și u-ul lui H e între capetele ei în ordinea u (incidența o pune pe poziția lui H);
		//       · PERECHEA: două bucăți care ating H, una la stânga și una la dreapta lui în u, pe aceeași poziție și între
		//         ele (perechea de la Pasul 1);
		//       · TIJA LA CAP: atinge tija lui H la capătul dinspre cap ȘI atinge H (rădăcina capului: aceeași poziție);
		//       · TIJA: tija lui H o atinge (la `corp` sau la `cap`), iar H e dincolo de TOATĂ linia (|v_H| > orice |poz| al
		//         ei) — tija pleacă din H, trece prin linie și merge spre portativ; nu se citește din sensul dat tijei (un
		//         sens greșit al nucleului nu poate face dintr-un arc al unui cap pierdut o linie suplimentară);
		//       · ÎN DREPT: nu atinge H, u-ul lui H e între capetele ei, iar H e dincolo de TOATĂ linia.
		//       Fără atingere, „dincolo” e o ordine sigură: între cap și linie e hârtie. Și ORICE tijă pe care o atinge
		//       trebuie să fie o legătură ca mai sus; altfel nu se etichetează deloc.
		//   Un ciot singur, de o singură parte a capului, nu se etichetează: topologic e identic cu un punct de augmentare
		//   lipit de cap (nu se ghicește).
		// Invariant: poziția discretă față de rânduri și ordinea u (orientarea portativului, §3 aprobat 2026-12-10) plus
		// incidența cu capul / tija; nicio lungime, grosime, fereastră în S sau unghi și nicio egalitate continuă între
		// centrul capului și linia care trece prin el. Pen Test: o linie suplimentară trasă în grabă, strâmbă sau scurtă,
		// rămâne un arc deschis între portativ și capul ei (ori prin el), pe poziția ei, traversat de tija capului. Strat 3:
		// eticheta `class` = "linie-suplimentară" și capetele servite (`ledgerHeads`) — nicio durată; Stratul 4 o citește ca
		// cerneală explicată (ne-ritmică).
		{
			std::unordered_map<int, const OStem*> stemOut;
			for (const auto& s : G.stems) stemOut[s.id] = &s;
			struct Geo { bool ok = false; double pMin = js::INF, pMax = -js::INF, uMin = js::INF, uMax = -js::INF; };
			std::vector<std::vector<Geo>> geo(uz.size(), std::vector<Geo>(staves.size()));
			for (size_t i = 0; i < uz.size(); i++) for (size_t k = 0; k < staves.size(); k++) {
				Geo& g = geo[i][k];
				for (int e : T.strokes[uz[i].z].edges) for (const auto& q : gE[e].points) {
					const Proj p = project(q[0], q[1], (int)k);
					g.ok = true;
					g.pMin = js::min2(g.pMin, p.v); g.pMax = js::max2(g.pMax, p.v); g.uMin = js::min2(g.uMin, p.u); g.uMax = js::max2(g.uMax, p.u);
				}
			}
			// (a) + (b) față de capul h, în cadrul portativului lui
			auto fits = [&](size_t i, const OHead& h) {
				const Geo& g = geo[i][h.staff];
				if (!g.ok || !(g.pMax - g.pMin < 1)) return false;
				if (h.v < 0) return g.pMax <= -2.5;
				if (h.v > 0) return g.pMin >= 2.5;
				return false;
			};
			// capul h e dincolo de toată linia (de partea lui, mai departe de portativ decât orice punct al ei)
			auto beyond = [&](size_t i, const OHead& h) { const Geo& g = geo[i][h.staff]; return h.v < 0 ? h.v < g.pMin : h.v > g.pMax; };
			// (0) arc deschis: o trăsătură deschisă, ori una „închisă” DOAR prin trecerea prin masa unui cap clasificat — muchiile
			//     ei, singure, nu formează niciun ciclu și fiecare masă atinsă e un cap (linia care intră în cap și iese din el:
			//     drumul prin masă revine pe ea, dar cerneala din afara capului e un arc). Un inel de muchii nu trece.
			// Un arc închis prin masa abia recuperată poate fi chiar conturul
			// capului. Nu folosim această deducție ca probă a unei alte linii.
			std::unordered_set<int> inferred;
			for (const auto& r : core.regions) if (r.privateContact && r.mass >= 0) inferred.insert(r.mass);
			auto openArc = [&](const Stroke& s) {
				if (!s.closed) return s.ends.size() == 2;
				std::unordered_map<int, int> par;
				std::function<int(int)> root = [&](int x) { auto it = par.find(x); if (it == par.end()) { par[x] = x; return x; } return it->second == x ? x : (it->second = root(it->second)); };
				for (int e : s.edges) {
					const int a = root(gE[e].a), b = root(gE[e].b);
					if (a == b) return false;
					par[a] = b;
				}
				for (int n : s.nodes) for (int m : T.g->nodes[n].masses) if (!headOfM.count(m)) return false;
				return true;
			};
			std::vector<char> pool(uz.size(), 0);           // (0) trecut: arc deschis, fără contact liber / nedecis
			std::vector<std::vector<int>> served(uz.size()); // capetele servite
			for (size_t i = 0; i < uz.size(); i++) {
				const Stroke& s = T.strokes[uz[i].z];
				if (!openArc(s)) continue;
				if (uz[i].sc.empty() && !inferred.empty()) {
					std::set<int> ends;
					for (int e : s.edges) for (int n : {gE[e].a, gE[e].b}) if (!ends.insert(n).second) ends.erase(n);
					if (ends.size() == 2) {
						bool loop = false;
						for (int m : gN[*ends.begin()].masses) if (inferred.count(m) && contains(gN[*ends.rbegin()].masses, m)) loop = true;
						if (loop) continue;
					}
				}
				bool ok = true;
				for (const auto& c : uz[i].sc) if (std::string(c.second) != "corp" && std::string(c.second) != "cap") ok = false;
				if (!ok) continue;
				// (tija la cap / la corp) fiecare tijă atinsă trebuie să lege linia de un cap al ei
				std::vector<int> hs;
				for (const auto& c : uz[i].sc) {
					bool any = false;
					const auto f = stemOut.find(c.first);
					if (f != stemOut.end()) for (int h : f->second->heads) {
						const OHead& H = G.heads[h];
						if (!fits(i, H)) continue;
						const bool atRoot = std::string(c.second) == "cap" && contains(uz[i].heads, h);
						if (!atRoot && !beyond(i, H)) continue;
						any = true; addU(hs, h);
					}
					if (!any) { ok = false; break; }
				}
				if (!ok) continue;
				pool[i] = 1;
				served[i] = hs;
				// (prin cap / în drept) u-ul capului între capetele liniei; fără atingere, capul e dincolo de toată linia
				for (const auto& h : G.heads) {
					const Geo& g = geo[i][h.staff];
					if (!fits(i, h) || !(g.uMin <= h.u && h.u <= g.uMax)) continue;
					if (contains(uz[i].heads, h.id) || beyond(i, h)) addU(served[i], h.id);
				}
			}
			// (perechea) două bucăți care ating capul, de o parte și de alta în u, pe aceeași poziție și între ele
			for (const auto& h : G.heads) {
				std::vector<size_t> L, R;
				for (size_t i = 0; i < uz.size(); i++) {
					if (!pool[i] || !contains(uz[i].heads, h.id) || !fits(i, h)) continue;
					const Geo& g = geo[i][h.staff];
					if (g.uMax < h.u) L.push_back(i);
					else if (g.uMin > h.u) R.push_back(i);
				}
				for (size_t a : L) for (size_t b : R) {
					const Geo &ga = geo[a][h.staff], &gb = geo[b][h.staff];
					if (js::max2(ga.pMax, gb.pMax) - js::min2(ga.pMin, gb.pMin) < 1) { addU(served[a], h.id); addU(served[b], h.id); }
				}
			}
			for (size_t i = 0; i < uz.size(); i++) {
				if (!pool[i] || served[i].empty()) continue;
				jset(uz[i].o, "class", jstr("linie-suplimentară"));
				jset(uz[i].o, "ledgerHeads", jints(sortedInts(served[i])));
			}
		}
		// (pintenul tijei · maratonul #2) O trăsătură neclasificată e PINTENUL unei tije dacă:
		//  (1) e un arc deschis care atinge DOAR capătul LIBER al unei singure tije: niciun cap, nicio grindă, bară ori masă,
		//      iar în nodurile ei nu mai stă altă trăsătură decât a tijei și rândurile;
		//  (2) scheletul ei nu e mai lung decât lățimea peniței măsurată pe ea (cea mai mare lățime din punctele ei): urma
		//      scheletului în cerneala vârfului (cârligul ridicării peniței), nu o trăsătură desenată — un steag, un ciot de
		//      grindă, o liniuță trasă lasă cerneală mai lungă decât e penița de lată;
		//  (3) poarta cernelii: rândul cel mai apropiat de vârf (pe portativul tijei) nu e îngroșat lângă vârf — de o parte și
		//      de alta, între ½ S și S de vârf, mediana grosimii cernelii lui pe normala portativului rămâne sub de două ori
		//      grosimea liniei (mediana aceleiași măsuri pe tot rândul). O grindă ori un steag care pleacă din vârf de-a lungul
		//      liniei e absorbit de rând (L2), iar pintenul e atunci singura urmă a lui în graf; cerneala îngroșată îl arată
		//      (pe V1: 7 din 15 pinteni, toți refuzați; cei 8 păstrați au rândul exact cât linia).
		// Clasa `pinten` — Stratul 4 o citește ca cerneală explicată (ne-ritmică). Pen Test: o grindă trasă cu o peniță
		// subțire exact pe linie nu se vede nici aici, nici fără pinten (tija care se oprește pe linie); poarta nu adaugă un
		// caz nou, scoate doar o blocare întâmplătoare acolo unde imaginea nu arată altă cerneală. Invariantul: incidența (un
		// singur vârf liber) și comparațiile cu mărimi măsurate pe aceeași pagină (lățimea peniței pe trăsătură, grosimea
		// liniei pe rând, S; mandatul §7); nicio mărime în pixeli; rotația prin cadrul θ (d0, n0). Stratul 3.
		{
			std::unordered_map<int, int> strokeOfStem;
			for (const auto& st : finalStems) strokeOfStem[st.id] = st.stroke;
			// rândul cel mai apropiat de vârf, pe portativul tijei: de o parte și de alta a vârfului, între ½ S și S, cerneala
			// lui nu e de două ori mai groasă decât linia (o grindă ori un steag lipit de linie îngroașă rândul lângă vârf)
			auto rowInkClean = [&](int k, double x, double y) {
				if (!R.model || k < 0 || k >= (int)staves.size()) return false;
				const GStaff& St = staves[k];
				if (St.rows.empty() || !(St.S > 0)) return false;
				const double Uq = x * d0[0] + y * d0[1], Vq = x * n0[0] + y * n0[1];
				int j = 0;
				for (int q = 1; q < (int)St.rows.size(); q++) if (js::abs(St.rows[q].a + St.rows[q].b * Uq - Vq) < js::abs(St.rows[j].a + St.rows[j].b * Uq - Vq)) j = q;
				const GRow& r = St.rows[j];
				const double m = rowMedian(k, j);
				if (!(m > 0)) return false;
				for (int sg : {-1, 1}) {
					std::vector<double> v;
					for (double t = St.S / 2; t <= St.S; t += stp) v.push_back(runAt(St, r, Uq + sg * t));
					if (!(medianOf(v) < 2 * m)) return false;
				}
				return true;
			};
			for (auto& U : uz) {
				if (U.o.get("class") || U.sc.size() != 1 || std::string(U.sc[0].second) != "liber" || !U.heads.empty()) continue;
				const JV& tc = *U.o.get("touches");
				if (!jintsOf(*tc.get("beams")).empty() || !jintsOf(*tc.get("barlines")).empty() || !jintsOf(*tc.get("masses")).empty()) continue;
				const Stroke& S0 = T.strokes[U.z];
				if (S0.closed || S0.ends.size() != 2) continue;
				const int sz = strokeOfStem.at(U.sc[0].first);
				bool alone = true;
				for (int n : S0.nodes) {
					if (!gN[n].masses.empty()) alone = false;
					for (int y : T.strokesAt[n]) if (y != U.z && y != sz && SG.rowOfStroke[y].staff < 0) alone = false;
				}
				if (!alone) continue;
				double len = 0, w = 0;
				for (int e : S0.edges) {
					const auto& P = gE[e].points;
					for (size_t q = 1; q < P.size(); q++) len += std::hypot(P[q][0] - P[q - 1][0], P[q][1] - P[q - 1][1]);
					for (double x : gE[e].widths) w = js::max2(w, x);
				}
				if (!(len <= w)) continue;
				const IStem* ps = nullptr;
				for (const auto& st : finalStems) if (st.id == U.sc[0].first) ps = &st;
				if (!ps || ps->headEnd < 0) continue;
				if (!rowInkClean(ps->staff, ps->headEnd == 0 ? ps->x2 : ps->x1, ps->headEnd == 0 ? ps->y2 : ps->y1)) continue;
				jset(U.o, "class", jstr("pinten"));
			}
		}
		// (urma proprie · Blocul C, ramura idsr/atasamente-cerneala) Scheletul de 1 px lasă, în cerneala unui obiect deja
		// identificat, urme care nu sunt obiecte: furca de la capătul bont al tijei, pintenul dintre tijă și cap, firul dublu
		// din lungul unei grinzi groase. Regula pintenului de mai sus le prinde doar pe cele singure la vârf și mai scurte
		// decât penița; aici ele se citesc pe CERNEALĂ, față de corpul trăsăturii de care țin:
		//  - CORPUL unei trăsături identificate (tijă, grindă) = reuniunea discurilor ei mediale (centrul: punctul de schelet;
		//    raza: jumătatea lățimii cernelii măsurate acolo de Stratul 1);
		//  - o trăsătură neclasificată, deschisă, e URMĂ dacă atinge o tijă ori o grindă și niciun punct al scheletului ei
		//    nu se depărtează de corpul unei trăsături identificate pe care o atinge cu mai mult de o lățime de peniță a
		//    acelei trăsături (mediana lățimilor ei; + cuantumul rasterului), ori stă în masa unui cap. De ce o lățime: la
		//    un capăt bont scheletul se desface în furcă spre colțurile capătului, iar brațele furcii nu pot fi mai lungi
		//    decât penița care a tras capătul;
		//  - ÎNCHIDEREA: în nodurile unei urme nu stau decât trăsături identificate, bare, rânduri, capete și alte urme; o
		//    urmă din care pleacă altă cerneală nu e urmă (rădăcina unui steag rămâne cu steagul, neexplicată).
		// Invariantul: conținerea cernelii în corpul trăsăturii + incidența; mărimea auto-calibrată: lățimea peniței pe
		// trăsătura însăși (aceeași margine de o lățime ca la lobul Blocului A). Pen Test: un steag, un punct, un cap ori un
		// ciot de grindă trebuie să pună cerneală în afara corpului tijei ca să existe; bavura din grosimea peniței nu poate
		// fi niciunul. Nicio mărime în pixeli, nicio lungime, nicio direcție a paginii. Clasa `pinten` (Stratul 4 o citește
		// ca explicată). Stratul 3.
		//   Lăsată afară, cu bună știință: PATA (masa) de la colțul grindă–tijă. Ea poate fi cerneală adunată la întoarcerea
		//   peniței, dar și ciotul unei a doua grinzi lipit de prima — nu se deosebesc prin conținere; rămâne neexplicată
		//   (a2) până când Stratul 4 o primește ca variabilă a ecuației.
		std::vector<char> ownZ(T.strokes.size(), 0);
		std::vector<double> wMed(T.strokes.size(), -1);
		auto penOf = [&](int z) {
			if (wMed[z] >= 0) return wMed[z];
			std::vector<double> ws;
			for (int e : T.strokes[z].edges) for (double w : gE[e].widths) ws.push_back(w);
			std::sort(ws.begin(), ws.end());
			return wMed[z] = ws.empty() ? 0 : ws[ws.size() / 2];
		};
		auto nearBody = [&](int z, double x, double y) {
			const double pen = penOf(z);
			for (int e : T.strokes[z].edges) {
				const auto& P = gE[e].points; const auto& W = gE[e].widths;
				for (size_t q = 0; q < P.size(); q++) {
					const double r = (q < W.size() ? W[q] : 0) / 2 + pen + stp, dx = P[q][0] - x, dy = P[q][1] - y;
					if (dx * dx + dy * dy <= r * r) return true;
				}
			}
			return false;
		};
		auto inHeadMass = [&](double x, double y) {
			for (const auto& kv : headOfM) {
				const auto& M = T.g->masses[kv.first];
				for (const auto& r : M.runs) if (js::abs(r[0] - y) <= stp && x >= r[1] - stp && x <= r[2] + stp) return true;
			}
			return false;
		};
		auto identified = [&](int y) { return stemOfZ.count(y) || beamOfZ.count(y); };
		// (urma proprie · LANȚUL, ramura claude/idsr-vizual) Scheletul unui capăt bont nu se desface mereu într-o singură
		// furcă: un braț al furcii poate avea la rândul lui un ciot (W-04 p3 m3: tija 110 → 806 → 807). Ciotul nu atinge
		// tija, deci regula de mai jos nu-l vedea, iar închiderea scotea apoi și brațul care-l ține. Aici incidența se
		// citește pe GRUPUL trăsăturilor neclasificate legate prin noduri comune: stăpânii grupului = trăsăturile
		// identificate (tije, grinzi) atinse de oricare membru; conținerea și închiderea rămân cele de mai jos, membru cu
		// membru. Tot aici, CAPUL: un grup care atinge masa unui cap identificat e al capului dacă scheletul fiecărui
		// membru stă în masa capului (± cuantumul rasterului) ori în corpul unui stăpân — fragmentele de contur ale unui
		// cap plin desenat în grabă (W-27 p3 m1, capul 158). Invariantul: incidența (pe grup) + conținerea cernelii în
		// corpul trăsăturii stăpân ori în masa capului; mărimea auto-calibrată: lățimea peniței stăpânului. Pen Test: felul
		// în care scheletul de 1 px rupe vârful peniței (o furcă sau un lanț) nu schimbă simbolul; un steag, un punct, o
		// alterație ori un ciot de grindă au cerneală în afara corpului tijei și în afara masei capului. Stratul 3.
		std::vector<size_t> grp(uz.size());
		std::vector<std::vector<int>> grpOwners(uz.size());
		std::vector<char> grpHead(uz.size(), 0);
		std::vector<std::vector<int>> grpHeads(uz.size()); // capetele (ieșirii) atinse de grup
		{
			std::unordered_map<int, size_t> candOf;
			for (size_t i = 0; i < uz.size(); i++) { grp[i] = i; if (!uz[i].o.get("class") && !T.strokes[uz[i].z].closed) candOf[uz[i].z] = i; }
			std::function<size_t(size_t)> root = [&](size_t x) { return grp[x] == x ? x : (grp[x] = root(grp[x])); };
			for (const auto& kv : candOf) for (int n : T.strokes[kv.first].nodes) for (int y : T.strokesAt[n]) {
				const auto f = candOf.find(y);
				if (f != candOf.end()) { const size_t a = root(kv.second), b = root(f->second); if (a != b) grp[a] = b; }
			}
			for (const auto& kv : candOf) {
				const size_t r = root(kv.second);
				for (int n : T.strokes[kv.first].nodes) {
					for (int y : T.strokesAt[n]) if (y != kv.first && identified(y)) addU(grpOwners[r], y);
					for (int m : gN[n].masses) if (headOfM.count(m)) { grpHead[r] = 1; for (int h : headOfM[m]) addU(grpHeads[r], h); }
				}
				if (!uz[kv.second].heads.empty()) { grpHead[r] = 1; for (int h : uz[kv.second].heads) addU(grpHeads[r], h); }
			}
			for (size_t i = 0; i < uz.size(); i++) grp[i] = root(i);
		}
		{
			for (size_t ui = 0; ui < uz.size(); ui++) {
				auto& U = uz[ui];
				if (U.o.get("class")) continue;
				const Stroke& S0 = T.strokes[U.z];
				if (S0.closed) continue;
				const std::vector<int>& owners = grpOwners[grp[ui]];
				if (owners.empty() && !grpHead[grp[ui]]) continue;
				// (conturul capului) un punct e al capului atins dacă stă la cel mult a + b de centrul lui (semiaxele capului,
				// mărimea lui proprie): bucla ori ciotul de pe marginea unui cap plin mâzgălit în grabă — numai pentru un grup
				// care nu atinge nicio tijă ori grindă (cerneala de lângă tijă poate fi a doua grindă ori un steag)
				auto nearHead = [&](double x, double y) {
					if (!owners.empty()) return false; // doar conturul curat: grupul nu atinge nicio tijă ori grindă
					for (int h : grpHeads[grp[ui]]) {
						const OHead& Hd = G.heads[h];
						const double Sk = Hd.staff >= 0 && Hd.staff < (int)staves.size() ? staves[Hd.staff].S : 0, r = (Hd.size0 + Hd.size1) / 2 * Sk;
						if (r > 0 && (x - Hd.x) * (x - Hd.x) + (y - Hd.y) * (y - Hd.y) <= r * r) return true;
					}
					return false;
				};
				bool all = true;
				for (int e : S0.edges) {
					for (const auto& q : gE[e].points) {
						bool in = inHeadMass(q[0], q[1]) || nearHead(q[0], q[1]);
						for (int z : owners) if (!in && nearBody(z, q[0], q[1])) in = true;
						if (!in) { all = false; break; }
					}
					if (!all) break;
				}
				if (all) ownZ[U.z] = 1;
			}
			bool ch = true;
			while (ch) {
				ch = false;
				for (auto& U : uz) {
					if (!ownZ[U.z]) continue;
					bool ok = true;
					for (int n : T.strokes[U.z].nodes) {
						for (int m : gN[n].masses) if (!headOfM.count(m)) ok = false;
						for (int y : T.strokesAt[n]) if (y != U.z && !rowOfZ.count(y) && !identified(y) && !barOfZ.count(y) && !ownZ[y]) ok = false;
					}
					if (!ok) { ownZ[U.z] = 0; ch = true; }
				}
			}
			for (auto& U : uz) if (ownZ[U.z]) jset(U.o, "class", jstr("pinten"));
		}
		// masele neclasificate (aceleași câmpuri ca mai sus); împinse în G.unexplained după trăsături
		struct UM { int m; JV o; };
		std::vector<UM> um;
		for (size_t m = 0; m < T.g->masses.size(); m++) {
			if (headOfM.count((int)m)) continue;
			if (m < core.symMass.size() && core.symMass[m] >= 0) continue; // (simbolurile) cerneala unei chei e explicată
			const auto& M = T.g->masses[m];
			std::array<double, 4> bx{{js::INF, js::INF, -js::INF, -js::INF}};
			for (const auto& r : M.runs) { bx[0] = js::min2(bx[0], r[1]); bx[2] = js::max2(bx[2], r[2]); bx[1] = js::min2(bx[1], r[0]); bx[3] = js::max2(bx[3], r[0]); }
			lines::GTouch t; t.masses = {(int)m}; t.nodes = M.nodes;
			const JV tc = touchJV(t);
			JV o = jobj({{"id", jnum((double)m)}, {"kind", jstr("masă")}, {"area", jnum(M.area)}, {"box", jarr({jnum(bx[0]), jnum(bx[1]), jnum(bx[2]), jnum(bx[3])})}});
			where2f(bx, tc, o);
			jset(o, "touches", tc);
			jset(o, "stemContacts", jarr(contacts(M.nodes)));
			// (b7 · sprint MUSCIMA) o masă de mărimea unui cap rămasă neexplicată poate fi capul unei note necitite
			if (m < core.headInk.size() && core.headInk[m]) jset(o, "class", jstr("cap-posibil"));
			um.push_back(UM{(int)m, std::move(o)});
		}
		// (PAUZA DE MĂSURĂ · rest.cpp) Blocul singur din zona unei măsuri închise: toată cerneala zonei, afară de rânduri și de
		// cele două bare, e o componentă lipită de un rând, de o parte a lui (regula și declarația §5: rest.cpp). Aici doar
		// legătura cu graful: trăsăturile și masele din componentă trebuie să fie TOATE neclasificate (niciun cap, nicio tijă,
		// nicio grindă, niciun simbol, niciun candidat de tijă — altfel nucleul a citit deja altceva din aceeași cerneală și
		// nu se afirmă nimic); ele primesc clasa `pauză-de-măsură` (explicate), iar faptul iese ca SEMNAL `pauză-de-măsură`
		// {staff, bars, shape, row, u, items}: shape = „bloc-agățat” (spre pozițiile mari ale portativului, sub rând) ori
		// „bloc-așezat” — partea e un fapt de cerneală raportat, nu durata. Între barele aceleiași granițe compuse nu e nicio
		// măsură (M3): acolo nu se emite. Nicio durată, niciun verdict (Stratul 4: blocul singur umple măsura, T).
		if (core.att && core.att->ok && R.model) {
			const AttMap& AM = *core.att;
			std::vector<RestBar> rb;
			for (const auto& b : G.barlines) rb.push_back(RestBar{b.id, b.stroke, b.staves});
			const std::vector<MeasureRest> MR = measureRests(*R.model, AM, SG, rb);
			if (!MR.empty()) {
				std::unordered_map<int, size_t> restOfComp, uzAt, umAt;
				for (size_t i = 0; i < MR.size(); i++) restOfComp[MR[i].comp] = i;
				for (size_t i = 0; i < uz.size(); i++) uzAt[uz[i].z] = i;
				for (size_t i = 0; i < um.size(); i++) umAt[um[i].m] = i;
				struct Own { std::vector<size_t> zs, ms; bool foreign = false; };
				std::vector<Own> own(MR.size());
				for (size_t z = 0; z < T.strokes.size(); z++) {
					std::vector<int> hit;
					for (int e : T.strokes[z].edges) for (const auto& q : gE[e].points) { const auto f = restOfComp.find(AM.compAt(q[0], q[1])); if (f != restOfComp.end()) addU(hit, (int)f->second); }
					if (hit.empty() || rowOfZ.count((int)z)) continue; // (rândul trece prin bloc: cerneala lui e a liniei)
					const auto f = uzAt.find((int)z);
					for (int i : hit) { if (f == uzAt.end() || uz[f->second].o.get("class")) own[(size_t)i].foreign = true; else own[(size_t)i].zs.push_back(f->second); }
				}
				for (size_t m = 0; m < T.g->masses.size(); m++) {
					std::vector<int> hit;
					for (const auto& r : T.g->masses[m].runs) for (double x : {(double)r[1], (r[1] + r[2]) / 2.0, (double)r[2]}) { const auto f = restOfComp.find(AM.compAt(x, r[0])); if (f != restOfComp.end()) addU(hit, (int)f->second); }
					if (hit.empty()) continue;
					const auto f = umAt.find((int)m);
					const JV* cl = f == umAt.end() ? nullptr : um[f->second].o.get("class");
					for (int i : hit) { if (f == umAt.end() || (cl && cl->s != "cap-posibil")) own[(size_t)i].foreign = true; else own[(size_t)i].ms.push_back(f->second); }
				}
				for (size_t i = 0; i < MR.size(); i++) {
					const MeasureRest& r = MR[i];
					if (own[i].foreign || (own[i].zs.empty() && own[i].ms.empty())) continue;
					bool inUnit = false;
					for (const auto& c : G.compound) if (const JV* cb = c.get("bars")) { const std::vector<int> bs = jintsOf(*cb); if (contains(bs, r.barL) && contains(bs, r.barR)) inUnit = true; }
					if (inUnit) continue;
					std::vector<JV> its;
					for (size_t k : own[i].zs) { jset(uz[k].o, "class", jstr("pauză-de-măsură")); its.push_back(jobj({{"kind", jstr("trăsătură")}, {"id", jnum(uz[k].z)}})); }
					for (size_t k : own[i].ms) { jset(um[k].o, "class", jstr("pauză-de-măsură")); its.push_back(jobj({{"kind", jstr("masă")}, {"id", jnum(um[k].m)}})); }
					const Proj q = project(r.x, r.y, r.staff);
					const auto r2 = [](double x) { return js::round(x * 100) / 100; };
					G.signals.push_back(jobj({{"kind", jstr("pauză-de-măsură")}, {"staff", jnum(r.staff)}, {"bars", jints({r.barL, r.barR})}, {"shape", jstr(r.side * sign > 0 ? "bloc-agățat" : "bloc-așezat")},
						{"row", jnum(r.row)}, {"u", jnum(q.u)}, {"x", jnum(r2(r.x))}, {"y", jnum(r2(r.y))}, {"box", jarr({jnum(r.box[0]), jnum(r.box[1]), jnum(r.box[2]), jnum(r.box[3])})}, {"contact", jnum(r2(r.contact))},
						{"items", jarr(its)},
						{"note", jstr("singura cerneală din zona măsurii, afară de rânduri și de bare: un bloc lipit de un rând, de o parte a lui — pauză-bloc singură în măsură (durata ei o dă Stratul 4)")}}));
				}
			}
		}
		// (Valul 1 de simboluri ritmice · steaguri + puncte de prelungire; decizia §3 din 2026-12-10) IPOTEZE de ritm din
		// cerneala neexplicată. Niciuna nu e sigură: o bavură de schelet e topologic identică cu un steag, iar o pată cu un
		// punct — ce le deosebește e o mărime (relativă la S). De aceea Stratul 3 nu clasifică: propune, ca SEMNAL, o variabilă
		// binară a Stratului 4 (steag-ambiguu: 0 vs. k steaguri; punct-ambiguu: ×1 vs. ×(2 − 2^−d)), pe care o decide ecuația
		// măsurii; cerneala numită rămâne în G.unexplained (Stratul 4 îi dă rolul după valoarea variabilei).
		//   Elementele: trăsăturile (fără liniile suplimentare etichetate) și masele neclasificate, grupate prin nodurile comune
		//   (incidență) în clustere.
		//   STEAGUL SEPARAT — invariantul: incidența. Clusterul atinge O SINGURĂ tijă, numai pe partea ei LIBERĂ (după ultimul
		//   cap, în ordinea nodurilor pe trăsătura tijei: capătul liber sau un nod de corp dincolo de capete), și nimic altceva
		//   din nucleu (niciun cap, nicio grindă, nicio bară; rândurile de portativ sunt îngăduite); tija are capete, sensul
		//   hotărât, nicio grindă și nicio grindă expusă (grindă-ambiguă: nu i se adaugă încă un nivel). Evidența (fereastră în
		//   S, doar pentru PROPUNERE): cerneala se depărtează de tijă cel puțin 0.5 S ȘI (are un vârf liber, ori o a doua
		//   prindere pe tijă, ori se depărtează cel puțin 1 S) — o bavură scurtă, închisă pe tijă, nu se propune.
		//   STEAGUL ÎN TRĂSĂTURA TIJEI (cârlig) — invariantul: ordinea pe drum. Pe partea liberă a unei tije eligibile, drumul
		//   trăsăturii se depărtează de ultimul cap până la un extrem, apoi SE ÎNTOARCE (ordinea v a portativului se inversează).
		//   Evidența: întoarcerea ≥ 0.5 S și coada după extrem ≥ 0.7 S. Un cluster prins NUMAI de vârful cârligului e restul
		//   aceluiași steag (nu un steag nou).
		//   k = cârligul (1) + prinderile distincte pe tijă ale clusterelor separate. O tijă primește cel mult un semnal.
		//   PUNCTUL DE PRELUNGIRE — invariantul: ordinea față de rânduri și față de cap (orientarea portativului, §3). Clusterul
		//   nu atinge nimic (niciun rând, cap, tijă, grindă, bară); toată cerneala lui e într-un singur spațiu al portativului
		//   (strict între pozițiile întregi m și m + 1 — un punct într-un spațiu nu atinge rândurile), spațiul e al capului sau
		//   vecin cu el (|m + ½ − poz| ≤ ½), clusterul e STRICT la dreapta cernelii capului în ordinea u și între ele nu stă
		//   niciun alt cap, nicio altă tijă și nicio bară. Staccato-ul (deasupra / dedesubtul capului) se suprapune în u cu
		//   capul: nu e la dreapta lui. Evidența: întinderea u ≤ 1 S și golul de la cap (ori de la punctul precedent, pentru
		//   punctul dublu) ≤ 1.5 S. d = lungimea lanțului din spațiu; pe un acord, toate spațiile cu lanț trebuie să dea
		//   același d (altfel nimic). Un cluster propus pentru tijele a două note nu se propune deloc.
		// Pen Test: un steag tras în grabă rămâne lipit de capătul liber al tijei lui, oricât de strâmb, gros sau scurt; un punct
		// pus în grabă rămâne la dreapta capului, în spațiul lui — iar mărimile, care nu trec Pen Test-ul, doar propun.
		// Strat 3: nicio durată, niciun verdict (Stratul 4 decide, prin ecuație).
		{
			std::unordered_map<int, OStem*> stemW;
			for (auto& s : G.stems) stemW[s.id] = &s;
			struct It { int kind; size_t idx; int id; const std::vector<int>* nodes; const std::vector<int>* edges; int mass; const JV* o; };
			std::vector<It> items;
			static const std::vector<int> none;
			for (size_t i = 0; i < uz.size(); i++) if (!uz[i].o.get("class") || uz[i].o.get("class")->s == "candidat-tijă") items.push_back(It{0, i, uz[i].z, &T.strokes[uz[i].z].nodes, &T.strokes[uz[i].z].edges, -1, &uz[i].o});
			for (size_t i = 0; i < um.size(); i++) if (!um[i].o.get("class") || um[i].o.get("class")->s != "pauză-de-măsură") items.push_back(It{1, i, um[i].m, &T.g->masses[um[i].m].nodes, &none, um[i].m, &um[i].o});
			const int N = (int)items.size();
			std::vector<int> par(N);
			for (int i = 0; i < N; i++) par[i] = i;
			std::function<int(int)> fr = [&](int i) { while (par[i] != i) { par[i] = par[par[i]]; i = par[i]; } return i; };
			std::unordered_map<int, int> firstAt;
			for (int i = 0; i < N; i++) for (int n : *items[i].nodes) { auto f = firstAt.find(n); if (f == firstAt.end()) firstAt[n] = i; else par[fr(i)] = fr(f->second); }
			struct SC { int stem; std::string at; int node; bool freePart; };
			struct Cl { std::vector<int> its; std::vector<int> heads, stems, beams, bars, nodes, edges, masses; bool rows = false; std::vector<SC> sc; };
			std::map<int, std::vector<int>> grp;
			for (int i = 0; i < N; i++) grp[fr(i)].push_back(i);
			std::vector<Cl> cls;
			for (const auto& kv : grp) {
				Cl c;
				c.its = kv.second;
				for (int i : c.its) {
					const JV& tc = *items[i].o->get("touches");
					for (int h : jintsOf(*tc.get("heads"))) addU(c.heads, h);
					for (int s : jintsOf(*tc.get("stems"))) addU(c.stems, s);
					for (int b : jintsOf(*tc.get("beams"))) addU(c.beams, b);
					for (int b : jintsOf(*tc.get("barlines"))) addU(c.bars, b);
					if (!tc.get("rows")->a.empty()) c.rows = true;
					for (int n : *items[i].nodes) addU(c.nodes, n);
					for (int e : *items[i].edges) c.edges.push_back(e);
					if (items[i].mass >= 0) c.masses.push_back(items[i].mass);
				}
				// contactele cu tijele finale: (tija, locul, nodul, pe partea liberă)
				for (const auto& st : finalStems) {
					const auto it = coreOfZ.find(st.stroke);
					if (it == coreOfZ.end()) continue;
					const CoreStem& cs = *it->second;
					const Stroke& se = T.strokes[st.stroke];
					for (int i = 0; i < (int)se.nodes.size(); i++) {
						const int n = se.nodes[i];
						if (!contains(c.nodes, n)) continue;
						const bool end = se.ends.size() == 2 && (n == se.ends[0] || n == se.ends[1]);
						const std::string at = !end ? "corp" : cs.free < 0 ? "nedecis" : n == se.ends[cs.free] ? "liber" : "cap";
						const bool fp = cs.free >= 0 && (at == "liber" || (at == "corp" && (cs.free == 1 ? i > cs.iHi : i < cs.iLo)));
						c.sc.push_back(SC{st.id, at, n, fp});
						addU(c.stems, st.id);
					}
				}
				cls.push_back(std::move(c));
			}
			// cerneala unui cluster în coordonatele unui portativ (u, v în S)
			auto inkOf = [&](const Cl& c, int k) {
				std::vector<Proj> P;
				for (int e : c.edges) for (const auto& q : gE[e].points) P.push_back(project(q[0], q[1], k));
				for (int m : c.masses) for (const auto& q : runPts(T.g->masses[m].runs)) P.push_back(project(q[0], q[1], k));
				return P;
			};
			auto itemsJV = [&](const std::vector<int>& cl) {
				std::vector<std::pair<int, int>> ks; // (fel, id): trăsăturile, apoi masele
				for (int ci : cl) for (int i : cls[ci].its) ks.push_back({items[i].kind, items[i].id});
				std::sort(ks.begin(), ks.end());
				std::vector<JV> a;
				for (const auto& k : ks) a.push_back(jobj({{"kind", jstr(k.first ? "masă" : "trăsătură")}, {"id", jnum(k.second)}}));
				return jarr(a);
			};
			const auto r2 = [](double x) { return js::round(x * 100) / 100; };
			auto eligible = [&](const IStem& st) {
				const auto it = coreOfZ.find(st.stroke);
				if (it == coreOfZ.end() || it->second->free < 0) return false;
				const OStem& o = *stemW.at(st.id);
				return !o.heads.empty() && o.beams.empty() && o.beamCount == 0 && o.altBeamCounts.empty();
			};
			// (A) cârligul în trăsătura tijei
			struct Hook { double rev, tail; int tip; };
			std::map<int, Hook> hookOf;
			for (const auto& st : finalStems) {
				if (!eligible(st)) continue;
				const CoreStem& cs = *coreOfZ.at(st.stroke);
				const Stroke& z = T.strokes[st.stroke];
				if (z.nodes.size() != z.edges.size() + 1 || z.ends.size() != 2) continue;
				std::vector<Proj> P;
				std::vector<int> at;
				int cur = z.nodes[0];
				bool okp = true;
				at.push_back(0);
				P.push_back(project(T.g->nodes[cur].x, T.g->nodes[cur].y, st.staff));
				for (size_t k = 0; k < z.edges.size() && okp; k++) {
					const auto& E = gE[z.edges[k]];
					if (E.a != cur && E.b != cur) { okp = false; break; }
					const bool fwd = E.a == cur;
					const int nP = (int)E.points.size();
					for (int q = 1; q < nP; q++) { const auto& pt = E.points[fwd ? q : nP - 1 - q]; P.push_back(project(pt[0], pt[1], st.staff)); }
					cur = fwd ? E.b : E.a;
					if (cur != z.nodes[k + 1]) okp = false;
					at.push_back((int)P.size() - 1);
				}
				if (!okp) continue;
				std::vector<Proj> Q;
				if (cs.free == 1) for (int q = at[cs.iHi]; q < (int)P.size(); q++) Q.push_back(P[q]);
				else for (int q = at[cs.iLo]; q >= 0; q--) Q.push_back(P[q]);
				if (Q.size() < 3) continue;
				int kx = 0;
				double best = 0;
				for (int q = 1; q < (int)Q.size(); q++) if (js::abs(Q[q].v - Q[0].v) > best) { best = js::abs(Q[q].v - Q[0].v); kx = q; }
				const double sg = Q[kx].v >= Q[0].v ? 1 : -1;
				const double rev = sg * (Q[kx].v - Q.back().v);
				double tail = 0;
				for (int q = kx + 1; q < (int)Q.size(); q++) tail += js::sqrt(sq(Q[q].u - Q[q - 1].u) + sq(Q[q].v - Q[q - 1].v));
				if (rev >= 0.5 && tail >= 0.7) hookOf[st.id] = Hook{rev, tail, z.ends[cs.free]};
			}
			// (B) steagurile separate
			struct Flag { int k = 0; std::vector<int> cl; std::vector<double> reach; };
			std::map<int, Flag> flagOf;
			std::unordered_map<int, const IStem*> istem;
			for (const auto& st : finalStems) istem[st.id] = &st;
			for (size_t ci = 0; ci < cls.size(); ci++) {
				const Cl& c = cls[ci];
				if (c.sc.empty() || !c.heads.empty() || !c.beams.empty() || !c.bars.empty() || c.stems.size() != 1) continue;
				// (pata) un cluster prins de tijă printr-o masă e cerneală topită chiar pe vârf: câte steaguri / grinzi stau în ea
				// nu se citește din prinderi (două grinzi topite se prind într-un singur nod) — nu se propune; rămâne neexplicat
				const int sid = c.stems[0];
				{
					bool fused = false;
					for (const auto& x : c.sc) for (int m : T.g->nodes[x.node].masses) if (contains(c.masses, m)) fused = true;
					if (fused) continue;
				}
				const auto fs = istem.find(sid);
				if (fs == istem.end() || !eligible(*fs->second)) continue;
				bool fp = true;
				std::vector<int> cn;
				for (const auto& x : c.sc) { fp = fp && x.freePart; addU(cn, x.node); }
				if (!fp) continue;
				// (vârful cârligului nu e un steag nou: clusterul prins NUMAI acolo e restul aceluiași steag; prinderile lui de
				//  dincolo de vârf trec prin aceeași evidență și se numără)
				const auto hk = hookOf.find(sid);
				if (hk != hookOf.end()) {
					std::vector<int> other;
					for (int n : cn) if (n != hk->second.tip) other.push_back(n);
					if (other.empty()) { flagOf[sid].cl.push_back((int)ci); continue; }
					cn = other;
				}
				// evidența: cât se depărtează cerneala de prinderile ei pe tijă; vârful liber
				const int k = fs->second->staff;
				std::vector<Proj> at;
				for (int n : cn) at.push_back(project(T.g->nodes[n].x, T.g->nodes[n].y, k));
				double reach = 0;
				for (const auto& p : inkOf(c, k)) {
					double d = js::INF;
					for (const auto& a : at) d = js::min2(d, js::sqrt(sq(p.u - a.u) + sq(p.v - a.v)));
					reach = js::max2(reach, d);
				}
				std::unordered_map<int, int> deg;
				for (int e : c.edges) { deg[gE[e].a]++; deg[gE[e].b]++; }
				bool tip = false;
				for (const auto& kv : deg) {
					if (kv.second != 1 || contains(cn, kv.first) || !T.g->nodes[kv.first].masses.empty()) continue;
					bool own = true;
					for (int z : T.strokesAt[kv.first]) {
						bool in = false;
						for (int i : c.its) if (items[i].kind == 0 && items[i].id == z) in = true;
						own = own && in;
					}
					if (own) { tip = true; break; }
				}
				if (!(reach >= 0.5 && (tip || cn.size() >= 2 || reach >= 1))) continue;
				Flag& f = flagOf[sid];
				f.cl.push_back((int)ci);
				f.k += (int)cn.size();
				f.reach.push_back(r2(reach));
			}
			for (const auto& kv : hookOf) flagOf[kv.first].k += 1;
			for (const auto& kv : flagOf) {
				if (kv.second.k <= 0) continue;
				OStem& o = *stemW.at(kv.first);
				const auto hk = hookOf.find(kv.first);
				const bool sep = !kv.second.reach.empty();
				const std::string src = hk != hookOf.end() ? (sep ? "cârlig-în-tijă+separat" : "cârlig-în-tijă") : "separat";
				o.flagAlt = kv.second.k;
				JV nul;
				JV ev = jobj({{"hook", hk == hookOf.end() ? nul : jobj({{"rev", jnum(r2(hk->second.rev))}, {"tail", jnum(r2(hk->second.tail))}})}, {"reach", jarr([&] { std::vector<JV> a; for (double r : kv.second.reach) a.push_back(jnum(r)); return a; }())}});
				const int k = kv.second.k;
				G.signals.push_back(jobj({{"kind", jstr("steag-ambiguu")}, {"stems", jints({kv.first})}, {"heads", jints(o.heads)}, {"flags", jnum(k)}, {"source", jstr(src)},
					{"items", itemsJV(kv.second.cl)}, {"readings", jarr({jstr("fără steag"), jstr(k == 1 ? std::string("1 steag") : std::to_string(k) + " steaguri")})}, {"evidence", ev},
					{"note", jstr("cerneală incidentă doar părții libere a tijei (ori întoarcerea drumului tijei): steag SAU bavură — mărimea doar propune; ecuația decide")}}));
			}
			// (C) punctele de prelungire
			struct Cand { int cl; int stem; int m; double u0, u1; };
			std::vector<Cand> cand;
			for (size_t ci = 0; ci < cls.size(); ci++) {
				const Cl& c = cls[ci];
				if (!c.sc.empty() || !c.heads.empty() || !c.stems.empty() || !c.beams.empty() || !c.bars.empty() || c.rows) continue;
				std::vector<int> stv; // portativele clusterului din contextul 2f (prin incluziune); gol = în afara portativelor
				for (int i : c.its) if (!outOfBand2f.count({items[i].kind == 0 ? "trăsătură" : "masă", items[i].id})) for (int k : jintsOf(*items[i].o->get("staves"))) addU(stv, k);
				std::map<int, std::vector<Proj>> inkAt;
				for (const auto& H : G.heads) {
					if (H.stems.size() != 1 || !headUx.count(H.id)) continue;
					if (!stv.empty() && !contains(stv, H.staff)) continue;
					const auto fs = stemW.find(H.stems[0]);
					if (fs == stemW.end()) continue;
					if (!inkAt.count(H.staff)) inkAt[H.staff] = inkOf(c, H.staff);
					const auto& P = inkAt[H.staff];
					if (P.empty()) continue;
					double u0 = js::INF, u1 = -js::INF, v0 = js::INF, v1 = -js::INF;
					for (const auto& p : P) { u0 = js::min2(u0, p.u); u1 = js::max2(u1, p.u); v0 = js::min2(v0, p.v); v1 = js::max2(v1, p.v); }
					const double m = std::floor(v0);
					if (!(v0 > m && v1 < m + 1)) continue;                       // un singur spațiu, strict
					if (js::abs(m + 0.5 - H.pos) > 0.5) continue;                   // spațiul capului sau vecin
					const double hx = headUx.at(H.id).second;
					if (!(u0 > hx)) continue;                                        // strict la dreapta cernelii capului
					if (u1 - u0 > 1) continue;                                       // (evidența; golul se verifică pe lanț)
					const OStem& S0 = *fs->second;
					bool between = false;                                            // nimic între cap și punct
					// Două tije exterioare de părți opuse ale portativului.
					// Capul exterior de peste portativ nu se interpune
					// între celălalt cap și punctul din spațiul său.
					auto opposite = [&](const OStem& other) {
						if (other.heads.size() != 1) return false;
						const double pos = G.heads[other.heads.front()].pos;
						return (m >= 0 && S0.vTop > 2 && other.vBottom < -2 && pos < -2) ||
							(m < 0 && S0.vBottom < -2 && other.vTop > 2 && pos > 2);
					};
					for (const auto& H2 : G.heads) if (H2.staff == H.staff && !contains(S0.heads, H2.id) && H2.u > hx && H2.u < u0) {
						if (H2.stems.size() == 1 && stemW.count(H2.stems.front()) && opposite(*stemW.at(H2.stems.front()))) continue;
						between = true;
					}
					for (const auto& s2 : G.stems) if (s2.staff == H.staff && s2.id != S0.id && s2.u > hx && s2.u < u0 && !opposite(s2)) between = true;
					for (const auto& b : G.barlines) for (const auto& ku : b.u) if (ku.first == H.staff && ku.second > hx && ku.second < u0) between = true;
					if (between) continue;
					cand.push_back(Cand{(int)ci, S0.id, (int)m, u0, u1});
				}
			}
			// un cluster propus pentru tijele a două note nu se propune deloc
			std::map<int, std::set<int>> stemsOfCl;
			for (const auto& x : cand) stemsOfCl[x.cl].insert(x.stem);
			std::map<std::pair<int, int>, std::vector<Cand>> bySlot; // (tijă, spațiu) → candidații
			for (const auto& x : cand) {
				if (stemsOfCl[x.cl].size() != 1) continue;
				auto& L = bySlot[{x.stem, x.m}];
				bool dup = false;
				for (const auto& y : L) dup = dup || y.cl == x.cl;
				if (!dup) L.push_back(x);
			}
			struct Dot { std::vector<int> cl, heads; std::set<int> d; };
			std::map<int, Dot> dotOf;
			for (auto& kv : bySlot) {
				const int sid = kv.first.first, m = kv.first.second;
				const OStem& S0 = *stemW.at(sid);
				double start = -js::INF;
				std::vector<int> hs;
				for (int h : S0.heads) {
					if (!headUx.count(h) || js::abs(m + 0.5 - G.heads[h].pos) > 0.5) continue;
					start = js::max2(start, headUx.at(h).second);
					hs.push_back(h);
				}
				auto& L = kv.second;
				std::sort(L.begin(), L.end(), [](const Cand& a, const Cand& b) { return a.u0 < b.u0 || (a.u0 == b.u0 && a.cl < b.cl); });
				std::vector<int> chain;
				double prev = start;
				for (const auto& x : L) {
					if (!(x.u0 > start)) continue;
					if (x.u0 - prev > 1.5) break;
					chain.push_back(x.cl);
					prev = js::max2(prev, x.u1);
				}
				if (chain.empty()) continue;
				Dot& D = dotOf[sid];
				for (int c : chain) addU(D.cl, c);
				for (int h : hs) addU(D.heads, h);
				D.d.insert((int)chain.size());
			}
			for (const auto& kv : dotOf) {
				if (kv.second.d.size() != 1) continue; // (spațiile acordului nu dau același număr de puncte: nimic)
				const int d = *kv.second.d.begin();
				G.signals.push_back(jobj({{"kind", jstr("punct-ambiguu")}, {"stems", jints({kv.first})}, {"heads", jints(sortedInts(kv.second.heads))}, {"dots", jnum(d)},
					{"items", itemsJV(kv.second.cl)}, {"readings", jarr({jstr("fără punct"), jstr(d == 1 ? std::string("1 punct") : std::to_string(d) + " puncte")})},
					{"note", jstr("cerneală izolată într-un spațiu, strict la dreapta capului, fără nimic între ele: punct de prelungire SAU pată — mărimea doar propune; ecuația decide")}}));
			}
		}
		for (auto& u : uz) G.unexplained.push_back(std::move(u.o));
		for (auto& m : um) G.unexplained.push_back(std::move(m.o));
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
	j.key("groups"); j.beginArr(); for (const auto& s : G.groups) writeJV(j, s); j.endArr();
	j.key("columns"); j.beginArr(); for (const auto& s : G.columns) writeJV(j, s); j.endArr();
	j.key("compound"); j.beginArr(); for (const auto& s : G.compound) writeJV(j, s); j.endArr();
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
		if (s.flagAlt > 0) { j.beginObj(); j.kn("p", 0.5); j.ki("beamCount", s.beamCount + s.flagAlt); j.ks("source", "steag"); j.endObj(); }
		j.endArr();
		j.endObj();
	}
	j.endArr();
	j.key("heads"); j.beginArr();
	for (const auto& h : G.heads) {
		j.beginObj();
		j.ki("id", h.id); kn(j, "x", h.x); kn(j, "y", h.y); j.ki("staff", h.staff); kn(j, "u", h.u); kn(j, "v", h.v); kn(j, "pos", h.pos); j.kb("hollow", h.hollow);
		kn(j, "area", h.area); j.key("size"); pair(j, {{h.size0, h.size1}}); kn(j, "axis", h.axis); j.kb("split", h.split);
		j.key("stems"); ints(j, h.stems); if (h.stems.empty()) { j.key("duration"); j.null(); } else kn(j, "duration", h.duration);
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
	j.key("residual"); j.beginArr(); for (const auto& s : G.residual) writeJV(j, s); j.endArr();
	j.key("disagree"); j.beginArr(); for (const auto& s : G.disagree) writeJV(j, s); j.endArr();
	j.key("unexplained"); j.beginArr(); for (const auto& s : G.unexplained) writeJV(j, s); j.endArr();
	j.key("symbols"); j.beginArr(); for (const auto& s : G.symbols) writeJV(j, s); j.endArr();
	j.key("stats"); j.beginObj(); j.ki("ms", G.ms); if (!G.empty) { j.ki("inspected", G.inspected); j.ki("strokes", G.strokes); } j.endObj();
	j.endObj();
}

} // namespace relations
