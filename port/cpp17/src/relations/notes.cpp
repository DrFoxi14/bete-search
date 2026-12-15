// IDSR · port C++17 · relations.js noteCore (Pașii 2.1–2.3): capete, tije, bare, grinzi, umplerea — DOAR din incidențele
// grafului de trăsături. Coordonatele servesc ieșirii și ORDINII de-a lungul unei trăsături; nicio lungime, grosime,
// raport sau prag în pixeli nu decide identitatea unui obiect. Singura excepție, explicită în CLAUDE.md §3 (P-SF1,
// stem-first): candidatul de tijă e TRANSVERSAL în cadrul θ al portativului (T) și își schimbă TREAPTA (P, ≥ ½ S).
#pragma STDC FP_CONTRACT OFF

#include <algorithm>
#include <map>
#include <stdexcept>
#include <string>

#include "attach.hpp"
#include "relations.hpp"
#include "symbols.hpp"

namespace relations {

NoteCore noteCore(const Topo& T, const js::OMap<int, RowRef>& rowOf, const std::vector<lines::LineP>& lines, const std::vector<RowRef>& rowOfStroke, const StaffGeom* SG, const SymbolMap* SY, const lines::InkModel* M, double fx, double fy) {
	const auto& nodes = T.g->nodes;
	const auto& edges = T.g->edges;
	const auto& masses = T.g->masses;
	const auto& faces = T.g->faces;
	const auto& strokes = T.strokes;
	const auto& strokeOf = T.strokeOf;
	const auto& strokesAt = T.strokesAt;
	std::unordered_map<int, const lines::Line*> lineById;
	for (const auto& L : lines) lineById[L->id] = L.get();
	auto lineOf = [&](int id) -> const lines::Line* { auto it = lineById.find(id); return it == lineById.end() ? nullptr : it->second; };
	// 1. trăsăturile de portativ: rândurile găsite în graf (staffCore) — aici doar citite
	auto isStaff = [&](int sid) { return rowOfStroke[sid].staff >= 0; };
	auto rowKey = [](const RowRef& R) { return R.staff * 16 + R.row; };
	// muchia de portativ (pentru inele): CONȚINUTĂ în banda unei primitive de rând (banda rândului = reuniunea benzilor)
	std::unordered_map<int, std::vector<const lines::Line*>> rowLines;
	for (const auto& kv : rowOf.items) { const lines::Line* L = lineOf(kv.first); if (!L) continue; rowLines[rowKey(kv.second)].push_back(L); }
	std::vector<char> staffEdgeSet(edges.size(), 0);
	for (const auto& E : edges) {
		ISet rows;
		for (int id : E.lineIds) { const RowRef* R = rowOf.get(id); if (R) rows.add(rowKey(*R)); }
		const lines::GNode* ends[2] = {&nodes[E.a], &nodes[E.b]};
		for (int k : rows.v) {
			const auto& RL = rowLines[k];
			auto inRow = [&](int id) { const RowRef* R = rowOf.get(id); return R && rowKey(*R) == k; };
			auto inRowBand = [&](double x, double y) { for (const auto* L : RL) if (lineBand(*L, x, y)) return true; return false; };
			bool onRowEnd[2];
			for (int i = 0; i < 2; i++) onRowEnd[i] = inRowBand(ends[i]->x, ends[i]->y);
			// (în afara benzii au voie doar punctele din cerneala nodurilor de capăt: discul unui nod de pe rând sau, la un colț
			//  al rândului cu altă primitivă, banda acesteia — colțul e cerneala amândurora)
			auto inEnd = [&](double x, double y) {
				for (int i = 0; i < 2; i++) {
					const auto& v = *ends[i];
					if (onRowEnd[i] && js::hypot(x - v.x, y - v.y) <= js::orv(v.width, 1) / 2 + 1) return true;
					if (v.kind == "corner" && v.hasLineIds) {
						bool anyIn = false, anyOut = false;
						for (int id : v.lineIds) if (inRow(id)) anyIn = true;
						if (anyIn) for (int id : v.lineIds) { const lines::Line* L = lineOf(id); if (!inRow(id) && L && lineBand(*L, x, y)) { anyOut = true; break; } }
						if (anyIn && anyOut) return true;
					}
				}
				return false;
			};
			bool all = true;
			for (const auto& q : E.points) if (!(inRowBand(q[0], q[1]) || inEnd(q[0], q[1]))) { all = false; break; }
			if (all) { staffEdgeSet[E.id] = 1; break; }
		}
	}
	auto staffEdge = [&](int e) { return staffEdgeSet[e] != 0; };

	// 2. regiunile: masele și inelele
	NoteCore C;
	auto& regions = C.regions;
	std::unordered_map<int, int> regOfMass;
	std::unordered_map<int, std::vector<int>> ringAt;
	for (const auto& M : masses) {
		regOfMass[M.id] = (int)regions.size();
		// (gaura proprie: o față mărginită numai de masă — sau și de linia care TRAVERSEAZĂ gaura; alta e un buzunar, D5)
		std::vector<const lines::GFace*> fs;
		for (int f : M.faces) if (f >= 0 && f < (int)faces.size()) fs.push_back(&faces[f]);
		auto crossing = [&](int e, const lines::GFace* F) {
			if (!staffEdge(e)) return false;
			for (const auto* G : fs) if (G != F && contains(G->edges, e)) return true;
			return false;
		};
		std::vector<int> own, pockets;
		for (const auto* F : fs) {
			bool all = true;
			for (int e : F->edges) if (!crossing(e, F)) { all = false; break; }
			(all ? own : pockets).push_back(F->id);
		}
		Region R;
		R.id = (int)regions.size(); R.ring = false; R.mass = M.id; R.holes = (int)own.size(); R.pockets = pockets;
		R.x = M.x; R.y = M.y; R.area = M.area; R.runs = M.runs;
		regions.push_back(std::move(R));
	}
	// (inelele: componentele 2-muchie-conexe ale grafului fără muchiile de portativ; excepție — cerneala comună: o muchie de
	//  portativ CONȚINUTĂ și în banda unei primitive proprii care nu e a niciunui rând)
	auto sharedWall = [&](const lines::GEdge& E) {
		for (int id : E.lineIds) {
			const lines::Line* L = lineOf(id);
			if (rowOf.has(id) || !L) continue;
			bool all = true;
			for (const auto& q : E.points) if (!lineBand(*L, q[0], q[1])) { all = false; break; }
			if (all) return true;
		}
		return false;
	};
	js::OMap<int, std::vector<std::array<int, 2>>> adj; // nod → [vecin, muchie], în ordinea inserției
	for (const auto& E : edges) {
		if (staffEdge(E.id) && !sharedWall(E)) continue;
		adj.at(E.a).push_back({{E.b, E.id}});
		adj.at(E.b).push_back({{E.a, E.id}});
	}
	std::unordered_map<int, int> tin, low;
	std::unordered_set<int> bridge;
	int timer = 0;
	struct Fr { int u, pe; size_t i; };
	for (const auto& kv : adj.items) {
		const int r0 = kv.first;
		if (tin.count(r0)) continue;
		tin[r0] = timer; low[r0] = timer; timer++;
		std::vector<Fr> stack{Fr{r0, -1, 0}};
		while (!stack.empty()) {
			const int u = stack.back().u, pe = stack.back().pe;
			const auto& list = *adj.get(u);
			if (stack.back().i < list.size()) {
				const auto ve = list[stack.back().i++];
				const int v = ve[0], e = ve[1];
				if (e == pe) continue;
				if (tin.count(v)) { low[u] = std::min(low[u], tin[v]); continue; }
				tin[v] = timer; low[v] = timer; timer++;
				stack.push_back(Fr{v, e, 0});
			} else {
				stack.pop_back();
				if (!stack.empty()) { const int p = stack.back().u; low[p] = std::min(low[p], low[u]); if (low[u] > tin[p]) bridge.insert(pe); }
			}
		}
	}
	std::unordered_map<int, int> ringOfNode;
	for (const auto& kv : adj.items) {
		const int r0 = kv.first;
		if (ringOfNode.count(r0)) continue;
		bool anyNonBridge = false;
		for (const auto& ve : kv.second) if (!bridge.count(ve[1])) anyNonBridge = true;
		if (!anyNonBridge) continue;
		const int id = (int)regions.size();
		ISet rim;
		std::vector<int> ns{r0};
		ringOfNode[r0] = id;
		for (size_t h = 0; h < ns.size(); h++) for (const auto& ve : *adj.get(ns[h])) {
			const int v = ve[0], e = ve[1];
			if (bridge.count(e)) continue;
			rim.add(e);
			if (!ringOfNode.count(v)) { ringOfNode[v] = id; ns.push_back(v); }
		}
		// (centrul și forma doar pentru ieșire: punctele laturilor)
		std::vector<Pair> pts;
		for (int e : rim.v) for (const auto& q : edges[e].points) pts.push_back(q);
		double sx = 0, sy = 0;
		for (const auto& q : pts) { sx += q[0]; sy += q[1]; }
		// (un ciclu din bucăți ale cel puțin două trăsături care continuă în afara lui — tije între două grinzi — e un cadru)
		ISet sharers;
		for (int e : rim.v) {
			const int z = strokeOf[e];
			if (isStaff(z)) continue;
			for (int f : strokes[z].edges) if (!rim.has(f)) { sharers.add(z); break; }
		}
		Region R;
		R.id = id; R.ring = true; R.holes = 1; R.x = sx / pts.size(); R.y = sy / pts.size(); R.area = 0;
		R.points = pts; R.edges = rim; R.nodes = ns; R.frame = sharers.size() >= 2;
		regions.push_back(std::move(R));
		for (int n : ns) ringAt[n] = {id};
	}

	// 3. ordinea pe trăsătură: drumul parcurs până la fiecare nod (doar pentru a compara, pe aceeași trăsătură)
	// (contractul Stratului 2: o muchie care nu atinge nodul curent vine după saltul peste o masă în s.nodes[k + 1], iar după
	//  un salt muchia următoare nu atinge nodul de dinaintea saltului — strokeIndex refuză întoarcerea prin masă —, deci
	//  pozițiile sunt exact câte noduri. O abatere e o încălcare a contractului: eroare explicită, fără citire în afara lui)
	auto posOf = [&](const Stroke& s) {
		auto broken = [&](const std::string& why) {
			return std::runtime_error("noteCore: trăsătura " + std::to_string(s.id) + " (" + std::to_string(s.nodes.size()) + " noduri, " +
				std::to_string(s.edges.size()) + " muchii): " + why + " — ordinea pe trăsătură nu e definită");
		};
		std::vector<double> pos{0};
		size_t k = 0;
		double t = 0;
		for (int e : s.edges) {
			if (k + 1 >= s.nodes.size()) throw broken("mai multe muchii decât nodurile lor");
			const auto& E = edges[e];
			const int cur = s.nodes[k];
			if (E.a != cur && E.b != cur) {
				if (k + 2 >= s.nodes.size()) throw broken("un salt fără nodul de după el");
				const int nx = s.nodes[k + 1]; t += js::hypot(nodes[nx].x - nodes[cur].x, nodes[nx].y - nodes[cur].y); k++; pos.push_back(t);
			}
			t += js::orv(E.length, 0); k++; pos.push_back(t);
		}
		if (pos.size() != s.nodes.size()) throw broken("poziții " + std::to_string(pos.size()) + " ≠ noduri");
		return pos;
	};
	// atingerile unei trăsături cu regiunile: { region, i } (i = indicele nodului în s.nodes)
	struct Contact { int region, i; };
	std::vector<char> cornerReg(regions.size(), 0);             // (C4) regiunile-colț grindă–tijă: nu sunt capete
	std::vector<char> cuspReg(regions.size(), 0);               // (vârful comun) nu sunt capete
	std::unordered_map<int, std::vector<Contact>> stubContacts; // (H1-ciot′) candidat → capul atins prin ciot
	auto contactsOf = [&](const Stroke& s) {
		std::vector<Contact> out;
		for (size_t i = 0; i < s.nodes.size(); i++) {
			const int n = s.nodes[i];
			for (int m : nodes[n].masses) { auto it = regOfMass.find(m); const int r = it == regOfMass.end() ? -1 : it->second; if (r >= 0 && (cornerReg[r] || cuspReg[r])) continue; out.push_back(Contact{r, (int)i}); }
			auto ra = ringAt.find(n);
			if (ra != ringAt.end()) for (int r : ra->second) {
				if (regions[r].frame || cuspReg[r]) continue;
				bool outside = false;
				for (int e : s.edges) if (!regions[r].edges.has(e)) { outside = true; break; }
				if (outside) out.push_back(Contact{r, (int)i});
			}
		}
		auto sc = stubContacts.find(s.id);
		if (sc != stubContacts.end()) for (const auto& c : sc->second) if (c.region < 0 || !cuspReg[c.region]) out.push_back(c);
		return out;
	};
	std::vector<signed char> hasContacts(strokes.size(), -1); // (contactsOf(s).length, ținut minte; golit când C4 / H1-ciot′ / vârful comun îl schimbă)
	auto touchesRegion = [&](int z) { if (hasContacts[z] < 0) hasContacts[z] = contactsOf(strokes[z]).empty() ? 0 : 1; return hasContacts[z] == 1; };
	auto resetContacts = [&]() { std::fill(hasContacts.begin(), hasContacts.end(), (signed char)-1); };

	// 3′. (P-SF1, stem-first) candidații de tijă, în cadrul θ al portativelor (staffGeometry). Excepția explicită §3:
	//   (T) coarda capăt→capăt a trăsăturii e mai aproape de normala portativului decât de direcția lui: |Δ·n0| > |Δ·d0|
	//       (≤ 45° față de normală; nicio verticală presupusă: cadrul e al portativului, oricât de rotit);
	//   (P) capetele trăsăturii stau în trepte diferite ale portativului ei: |Δpoz| ≥ ½ (poz în S, 1 = un spațiu = două
	//       trepte, deci ½ = O treaptă) — adimensional, fără pixeli; DISTINCT de cele două trepte (|Δpoz| < 1) ale brațului
	//       de linie suplimentară din build();
	//   (ne-bară) nu trece monoton, fără regiune, prin toate cele 5 rânduri ale aceluiași portativ.
	// Fără portative (fără cadru), niciun candidat: tijele rămân cele de dinainte (orice trăsătură deschisă cu regiune).
	std::vector<char> cand(strokes.size(), 0), isTr(strokes.size(), 0), isStep(strokes.size(), 0);
	const bool haveFrame = SG && !SG->staves.empty();
	auto provK = [&](double x, double y) { // portativul cel mai apropiat al unui punct (ca provAt din build)
		const double U = x * SG->d0[0] + y * SG->d0[1], V = x * SG->n0[0] + y * SG->n0[1];
		int bk = -1; double bs = 0;
		for (size_t k = 0; k < SG->staves.size(); k++) {
			const GStaff& St = SG->staves[k];
			const double pv = staffPosProv(St, U, V), out = js::max({0, St.U0 - 2 * St.S - U, U - St.U1 - 2 * St.S}) / St.S, score = js::abs(pv) + 4 * out;
			if (bk < 0 || score < bs) { bk = (int)k; bs = score; }
		}
		return bk;
	};
	auto barShape = [&](const Stroke& s) {
		if (isStaff(s.id) || s.closed || touchesRegion(s.id)) return false;
		js::OMap<int, std::vector<int>> seq;
		for (int n : s.nodes) for (int z : strokesAt[n]) {
			const RowRef R = rowOfStroke[z];
			if (R.staff < 0) continue;
			auto& q = seq.at(R.staff);
			if (q.empty() || q.back() != R.row) q.push_back(R.row);
		}
		for (const auto& kv : seq.items) {
			const auto& q = kv.second;
			std::vector<int> u = q;
			std::sort(u.begin(), u.end());
			u.erase(std::unique(u.begin(), u.end()), u.end());
			if (u.size() < 5) continue;
			bool up = true, down = true;
			for (size_t i = 1; i < q.size(); i++) { if (q[i] < q[i - 1]) up = false; if (q[i] > q[i - 1]) down = false; }
			if (up || down) return true;
		}
		return false;
	};
	if (haveFrame) {
		const auto d0 = SG->d0, n0 = SG->n0;
		for (const auto& s : strokes) {
			if (isStaff(s.id) || s.closed || s.ends.size() != 2) continue;
			const auto &a = nodes[s.ends[0]], &b = nodes[s.ends[1]];
			const double dx = b.x - a.x, dy = b.y - a.y, du = dx * d0[0] + dy * d0[1], dv = dx * n0[0] + dy * n0[1];
			isTr[s.id] = js::abs(dv) > js::abs(du) ? 1 : 0;                                    // (T)
			const int k = provK((a.x + b.x) / 2, (a.y + b.y) / 2);
			if (k < 0) continue;
			const GStaff& St = SG->staves[k];
			const double pa = staffPosProv(St, a.x * d0[0] + a.y * d0[1], a.x * n0[0] + a.y * n0[1]), pb = staffPosProv(St, b.x * d0[0] + b.y * d0[1], b.x * n0[0] + b.y * n0[1]);
			isStep[s.id] = js::abs(pa - pb) >= 0.5 ? 1 : 0;                                    // (P)
			if (isTr[s.id] && isStep[s.id] && !barShape(s)) cand[s.id] = 1;                    // (ne-bară)
		}
	}
	std::vector<JV> symSignals;
	std::vector<char> symReg(regions.size(), 0); // (simbolurile) regiunile din cerneala unui simbol
	// (simbolurile) o trăsătură care atinge masa ori inelul unui simbol e cerneală care pleacă din simbol, nu bucată liberă
	// de grindă: regula simbolului scoate regiunea dintre capete, nu face din cerneala din jurul ei o grindă (incidență)
	auto touchesSym = [&](const Stroke& s) {
		for (int n : s.nodes) {
			for (int m : nodes[n].masses) { auto it = regOfMass.find(m); if (it != regOfMass.end() && symReg[it->second]) return true; }
			auto ra = ringAt.find(n);
			if (ra != ringAt.end()) for (int r : ra->second) if (symReg[r]) for (int e : s.edges) if (!regions[r].edges.has(e)) return true;
		}
		return false;
	};
	// (simbolurile din imagine · sprint MUSCIMA, Blocul 2; symbols.cpp) Cerneala unui simbol recunoscut în imagine (cheie)
	// nu e cap, tijă ori bară: trăsăturile ale căror puncte cad în majoritate pe componentele simbolului ies din candidați
	// (ca la vârful comun), masele și inelele lui nu mai sunt regiuni de cap; build() o scoate din cerneala neexplicată și o
	// expune în `symbols`. Votul: pixelul de cerneală (liniile scoase) cel mai apropiat de fiecare punct, la ≤ 2 pixeli de
	// lucru — apartenența la o componentă, nicio mărime nouă.
	C.symStroke.assign(strokes.size(), -1);
	C.symMass.assign(masses.size(), -1);
	if (SY && SY->ok && !SY->syms.empty()) {
		auto vote = [&](const std::vector<std::array<double, 2>>& pts, int r) {
			// punctele fără cerneală rămasă (−2: pe o linie de portativ scoasă) nu votează; simbolul cu cele mai multe puncte,
			// dacă are cel puțin jumătate din punctele cu cerneală
			std::map<int, int> cnt;
			int nInk = 0;
			for (const auto& q : pts) { const int a = SY->symAt(q[0], q[1], r); if (a == -2) continue; if (a >= 0) cnt[a]++; nInk++; }
			int best = -1, bn = 0;
			for (const auto& kv : cnt) if (kv.second > bn) { bn = kv.second; best = kv.first; }
			return best >= 0 && 2 * bn >= nInk ? best : -1;
		};
		for (const auto& s : strokes) {
			if (isStaff(s.id)) continue;
			std::vector<std::array<double, 2>> pts;
			for (int e : s.edges) for (const auto& q : edges[e].points) pts.push_back({q[0], q[1]});
			if (pts.empty()) continue;
			C.symStroke[s.id] = vote(pts, 2);
		}
		for (const auto& M : masses) {
			std::vector<std::array<double, 2>> pts;
			for (const auto& r : M.runs) for (double x = r[1]; x <= r[2]; x += 1) pts.push_back({x, r[0]});
			if (pts.empty()) for (const auto& lb : M.lobes) pts.push_back({lb.x, lb.y});
			if (pts.empty()) continue;
			C.symMass[M.id] = vote(pts, 1);
		}
		std::vector<std::vector<int>> zs(SY->syms.size()), ms(SY->syms.size()), rs(SY->syms.size());
		for (const auto& s : strokes) if (C.symStroke[s.id] >= 0) { zs[C.symStroke[s.id]].push_back(s.id); cand[s.id] = 0; }
		for (const auto& M : masses) if (C.symMass[M.id] >= 0) ms[C.symMass[M.id]].push_back(M.id);
		for (const auto& R : regions) {
			int sy = -1;
			if (!R.ring && R.mass >= 0) sy = C.symMass[R.mass];
			else if (R.ring && !R.points.empty()) { std::vector<std::array<double, 2>> pts; for (const auto& q : R.points) pts.push_back({q[0], q[1]}); sy = vote(pts, 2); }
			if (sy < 0) continue;
			cuspReg[R.id] = 1; symReg[R.id] = 1;
			rs[sy].push_back(R.id);
		}
		for (size_t i = 0; i < SY->syms.size(); i++) {
			const Symbol& S = SY->syms[i];
			const double r2 = 100;
			auto rnd = [&](double x) { return js::round(x * r2) / r2; };
			std::vector<int> es;
			for (int z : zs[i]) for (int e : strokes[z].edges) es.push_back(e);
			std::sort(es.begin(), es.end());
			es.erase(std::unique(es.begin(), es.end()), es.end());
			C.symbols.push_back(jobj({{"id", jnum((double)i)}, {"kind", jstr(S.kind)}, {"staff", jnum(S.staff)}, {"strokes", jints(zs[i])}, {"edges", jints(es)}, {"masses", jints(ms[i])},
				{"u", jarr({jnum(rnd(S.u0)), jnum(rnd(S.u1))})}, {"pos", jarr({jnum(rnd(S.p0)), jnum(rnd(S.p1))})}, {"note", jstr(S.note)}}));
			symSignals.push_back(jobj({{"kind", jstr("simbol")}, {"symbol", jstr(S.kind)}, {"staff", jnum(S.staff)}, {"strokes", jints(zs[i])}, {"regions", jints(rs[i])},
				{"note", jstr("cerneala unui simbol recunoscut în imagine (symbols): nu e cap, tijă ori bară; scoasă din cerneala neexplicată")}}));
		}
		resetContacts();
	}
	// regiunile atinse DIRECT de un candidat (contactele brute, înainte de C4 / H1-ciot′)
	std::vector<char> directByCand(regions.size(), 0);
	for (const auto& s : strokes) if (cand[s.id]) for (const auto& c : contactsOf(s)) if (c.region >= 0) directByCand[c.region] = 1;

	// (C4) colțul grindă–tijă: candidat cu regiuni la AMBELE extreme; o extremă e colț dacă din regiunea ei (masă), prin
	// trăsături care nu sunt nici rând, nici candidat (și prin masele lor), se ajunge la un nod al ALTUI candidat — iar din
	// cealaltă nu. Masa-colț nu e cap: e cerneala comună a grinzii cu tija (partea liberă a tijei trece prin ea).
	// (colțul grindă–tijă, ca la C4) din masa regiunii, prin trăsături care nu sunt nici rând, nici candidat (și prin masele lor),
	// se ajunge la un nod al ALTUI candidat. `beamOnly` (sensul răsturnat): drumul trece doar prin trăsături netransversale —
	// grinda pleacă de-a lungul portativului — și un candidat care atinge chiar masa nu e o grindă (steagul ori tija vecină
	// a unui cap în acord pornesc din cap).
	auto reachesOther = [&](int rid, int self, bool beamOnly = false, bool rings = false) {
		const Region& R = regions[rid];
		if (R.ring ? !rings : R.mass < 0) return false;
		std::vector<int> q; std::unordered_set<int> seenN, seenZ, seenM;
		if (R.ring) { for (int n : R.nodes) if (seenN.insert(n).second) q.push_back(n); }
		else { seenM.insert(R.mass); for (int n : masses[R.mass].nodes) if (seenN.insert(n).second) q.push_back(n); }
		const std::unordered_set<int> start(q.begin(), q.end());
		for (size_t h = 0; h < q.size(); h++) {
			const int n = q[h];
			for (int z : strokesAt[n]) {
				if (z == self || isStaff(z) || C.symStroke[z] >= 0) continue; // (simbolurile) cerneala unui simbol nu leagă
				if (cand[z]) { if (!beamOnly || !start.count(n)) return true; continue; }
				if (beamOnly && isTr[z]) continue;
				if (!seenZ.insert(z).second) continue;
				for (int m : strokes[z].nodes) {
					if (seenN.insert(m).second) q.push_back(m);
					for (int mm : nodes[m].masses) if (seenM.insert(mm).second) for (int m2 : masses[mm].nodes) if (seenN.insert(m2).second) q.push_back(m2);
				}
			}
		}
		return false;
	};
	if (haveFrame) {
		std::vector<int> mark;
		for (const auto& s : strokes) {
			if (!cand[s.id]) continue;
			const auto cs = contactsOf(s);
			if (cs.empty()) continue;
			const auto pos = posOf(s);
			const double L = pos.back();
			int iLo = cs[0].i, iHi = cs[0].i;
			for (const auto& c : cs) { iLo = std::min(iLo, c.i); iHi = std::max(iHi, c.i); }
			if ((pos[iLo] > 0) || (L - pos[iHi] > 0)) continue; // doar regiuni la ambele extreme
			std::vector<int> side[2];
			for (const auto& c : cs) { if (c.region < 0) continue; if (c.i == iLo && !contains(side[0], c.region)) side[0].push_back(c.region); if (c.i == iHi && !contains(side[1], c.region)) side[1].push_back(c.region); }
			bool reach[2] = {false, false};
			for (int k = 0; k < 2; k++) for (int r : side[k]) if (reachesOther(r, s.id)) { reach[k] = true; break; }
			if (reach[0] == reach[1]) continue;
			const int k = reach[0] ? 0 : 1;
			bool shared = false; for (int r : side[k]) if (contains(side[1 - k], r)) shared = true;
			if (shared) continue;
			for (int r : side[k]) if (!regions[r].ring) mark.push_back(r);
		}
		for (int r : mark) cornerReg[r] = 1;
		resetContacts();
	}

	// (H1-ciot′) tija ruptă la o joncțiune (linia portativului, un colț): candidat fără regiune; din nodul unui CAPĂT al lui
	// pleacă un ciot — trăsătură deschisă, nici rând, nici candidat, transversală (T) și în aceeași treaptă (non-P) — care
	// atinge exact o regiune G, neatinsă direct de alt candidat; condiția ține la un singur capăt. Ciotul e aceeași trăsătură
	// de pix, ruptă de schelet la joncțiune (cauza de fond: încrucișarea X din strokeIndex cere aceeași primitivă — backlog L2).
	if (haveFrame) {
		std::unordered_map<int, std::vector<Contact>> add;
		for (const auto& s : strokes) {
			if (!cand[s.id] || !contactsOf(s).empty() || s.ends.size() != 2) continue;
			int got[2] = {-1, -1};
			for (int k = 0; k < 2; k++) {
				std::vector<int> G;
				for (int q : strokesAt[s.ends[k]]) {
					if (q == s.id || isStaff(q) || cand[q] || strokes[q].closed || C.symStroke[q] >= 0) continue;
					if (!(isTr[q] && !isStep[q])) continue;
					for (const auto& c : contactsOf(strokes[q])) if (c.region >= 0 && !contains(G, c.region)) G.push_back(c.region);
				}
				if (G.size() == 1 && !directByCand[G[0]]) got[k] = G[0];
			}
			if ((got[0] >= 0) == (got[1] >= 0)) continue;
			const int k = got[0] >= 0 ? 0 : 1;
			add[s.id].push_back(Contact{got[k], k == 0 ? 0 : (int)s.nodes.size() - 1});
		}
		for (auto& kv : add) for (auto& c : kv.second) stubContacts[kv.first].push_back(c);
		resetContacts();
	}

	// (scara alterației · P-ACC1, aprobat 2026-12-11) Doi candidați de tijă A, B NU sunt tije dacă:
	//   (i)   ating ACELEAȘI regiuni, R(A) = R(B) ≠ ∅, și fiecare regiune din R e atinsă de exact acești doi candidați;
	//   (ii)  n-au niciun capăt comun (două jumătăți ale aceleiași linii, tăiate cap la cap de o masă, rămân tije);
	//   (iii) au o a doua treaptă: |R| ≥ 2, ori o trăsătură — nici rând, nici candidat — care îi atinge pe amândoi și pe
	//         niciun alt candidat.
	// Diezul și becarul: două transversale legate de două bare; o notă nu are două tije pe exact aceleași capete, legate
	// încă o dată între ele. Invariantul: incidența (aceleași regiuni, exclusive, și a doua legătură); nicio lungime,
	// grosime, unghi sau pixel. Cerneala rămâne în G.unexplained (rolul ei în Stratul 4 nu se schimbă); semnalul
	// `scară-alterație` numește trăsăturile, regiunile (→ capetele de ieșire, dacă sunt) și treapta, ca dovadă.
	std::vector<char> ladder(strokes.size(), 0);
	std::vector<JV> ladderSignals;
	if (haveFrame) {
		std::map<int, std::vector<int>> candsOn; // regiune → candidații care o ating (ordine deterministă)
		std::map<int, std::vector<int>> regsOf;  // candidat → regiunile lui, sortate
		for (const auto& s : strokes) {
			if (!cand[s.id]) continue;
			std::vector<int> rs;
			for (const auto& c : contactsOf(s)) if (c.region >= 0 && !contains(rs, c.region)) rs.push_back(c.region);
			if (rs.empty()) continue;
			std::sort(rs.begin(), rs.end());
			regsOf[s.id] = rs;
			for (int r : rs) candsOn[r].push_back(s.id);
		}
		for (const auto& kv : candsOn) {
			if (kv.second.size() != 2) continue;
			const int A = kv.second[0], B = kv.second[1];
			const auto& R = regsOf[A];
			if (regsOf[B] != R || kv.first != R.front()) continue; // (i); perechea, o singură dată (la prima ei regiune)
			bool shareEnd = false;
			for (int a : strokes[A].ends) for (int b : strokes[B].ends) if (a == b) shareEnd = true;
			if (shareEnd) continue; // (ii)
			bool excl = true;
			for (int r : R) if (candsOn[r].size() != 2) excl = false;
			if (!excl) continue;
			int rungZ = -1; // (iii) treapta-trăsătură, când |R| = 1
			if (R.size() < 2) {
				std::unordered_set<int> nB(strokes[B].nodes.begin(), strokes[B].nodes.end());
				for (int n : strokes[A].nodes) for (int q : strokesAt[n]) {
					if (rungZ >= 0 || q == A || q == B || isStaff(q) || cand[q] || C.symStroke[q] >= 0) continue;
					bool touchB = false;
					for (int m : strokes[q].nodes) if (nB.count(m)) touchB = true;
					if (!touchB) continue;
					bool other = false;
					for (int m : strokes[q].nodes) for (int w : strokesAt[m]) if (w != A && w != B && cand[w]) other = true;
					if (!other) rungZ = q;
				}
				if (rungZ < 0) continue;
			}
			ladder[A] = 1; ladder[B] = 1;
			ladderSignals.push_back(jobj({{"kind", jstr("scară-alterație")}, {"strokes", jints({A, B})}, {"regions", jints(R)}, {"rung", rungZ >= 0 ? jnum(rungZ) : JV()},
				{"note", jstr("două transversale pe exact aceleași regiuni, legate încă o dată între ele (diez / becar): nu sunt tije; cerneala rămâne neexplicată")}}));
		}
	}

	// (vârful comun · P-SYM1, aprobat 2026-12-11) O regiune R pe care ≥ 2 candidați de tijă — ne-scară, cu un braț liber
	// (ar deveni tije) — se TERMINĂ (R atinge doar un capăt al fiecăruia, nu interiorul și nu ambele capete) și ale căror
	// capete opuse stau de ACEEAȘI parte a lui R după normala portativului n0 nu e cap: un cap poartă cel mult o tijă pe o
	// parte (două voci pe un cap: părți opuse). Joncțiunea tijă–steag, grila unei alterații, pata de capăt a unei grinzi,
	// trăsăturile unei chei / cifre / litere / acolade. Contactele cu R se scot (ca la colțul C4: aceleași locuri — contactsOf,
	// ciotul H1, partea liberă a tijei prin masă); R rămâne însă regiune pentru regula barei de mai jos (coloana unei chei do,
	// eliberată de pată, nu devine bară). Cerneala rămâne în G.unexplained; semnalul `vârf-comun` numește trăsăturile,
	// regiunea (→ capetele de ieșire: niciunul) și partea. Invariantul: incidența + semnul orientării față de portativ
	// (decizia §3 din 2026-12-10, relativ la cadrul θ); nicio lungime, grosime, unghi sau pixel.
	std::vector<JV> cuspSignals;
	std::vector<char> cuspZ(strokes.size(), 0);
	for (size_t z = 0; z < strokes.size(); z++) if (C.symStroke[z] >= 0) cuspZ[z] = 1; // (simbolurile, mai sus)
	if (haveFrame) {
		std::map<int, std::vector<std::pair<int, int>>> endsOn; // regiune → (candidat, partea capătului opus: −1 / 0 / +1)
		for (const auto& s : strokes) {
			if (!cand[s.id] || ladder[s.id] || s.closed || s.ends.size() != 2) continue;
			const auto cs = contactsOf(s);
			if (cs.empty()) continue;
			const auto pos = posOf(s);
			const double L = pos.back();
			int iLo = cs[0].i, iHi = cs[0].i;
			for (const auto& c : cs) { iLo = std::min(iLo, c.i); iHi = std::max(iHi, c.i); }
			if (!(pos[iLo] > 0) && !(L - pos[iHi] > 0)) continue; // regiuni la ambele extreme: nu devine tijă
			const int last = (int)s.nodes.size() - 1;
			std::map<int, std::vector<int>> at;
			for (const auto& c : cs) if (c.region >= 0) at[c.region].push_back(c.i);
			for (const auto& kv : at) {
				bool e0 = false, e1 = false, inner = false;
				for (int i : kv.second) { if (i == 0) e0 = true; else if (i == last) e1 = true; else inner = true; }
				if (inner || e0 == e1) continue; // traversează R, ori R e la ambele capete: nu e un capăt simplu
				const Region& R = regions[kv.first];
				const auto& o = nodes[s.ends[e0 ? 1 : 0]];
				const double d = (o.x - R.x) * SG->n0[0] + (o.y - R.y) * SG->n0[1];
				endsOn[kv.first].push_back({s.id, d > 0 ? 1 : d < 0 ? -1 : 0});
			}
		}
		for (const auto& kv : endsOn) {
			std::map<int, int> per;
			for (const auto& x : kv.second) per[x.second]++;
			int side = 2;
			for (const auto& p : per) if (p.second >= 2) { side = p.first; break; }
			if (side == 2) continue;
			cuspReg[kv.first] = 1;
			std::vector<int> zs;
			for (const auto& x : kv.second) { zs.push_back(x.first); cuspZ[x.first] = 1; }
			cuspSignals.push_back(jobj({{"kind", jstr("vârf-comun")}, {"strokes", jints(zs)}, {"regions", jints({kv.first})}, {"side", jnum(side)},
				{"note", jstr("două sau mai multe trăsături transversale se termină pe aceeași pată și pleacă de aceeași parte (după normala portativului): un cap poartă cel mult o tijă pe o parte — joncțiune tijă–steag, alterație, capăt de grindă, cheie, cifră sau literă; cerneala rămâne neexplicată")}}));
		}
		// (inelul traversat · sprint MUSCIMA) Un INEL din care cerneala a cel puțin DOI candidați de tijă distincți pleacă de
		// AMBELE părți (după normala portativului n0; brațele = părțile candidaților dinaintea primului și de după ultimul
		// contact cu inelul) nu e cap gol: celula unui diez / becar (verticalele trec pe lângă ea), hârtia dintre coloanele
		// unei chei do, bucla steag–tijă. Un cap gol își poartă tija de o parte; tija care depășește capul în grabă, ori tija
		// unui acord care trece pe lângă mai multe capete, e O singură trăsătură (rămâne). Două voci pe același cap gol (tije
		// de părți opuse) se potrivesc și ele: cerneala rămâne neexplicată (omisiune cinstită, Stratul 4 nu afirmă). Ca la
		// vârful comun: contactele cu inelul se scot, cerneala rămâne în G.unexplained, semnalul `inel-traversat` numește
		// trăsăturile. Invariantul: incidența + semnul orientării față de portativ; nicio lungime, grosime, unghi sau pixel.
		{
			std::map<int, std::pair<std::vector<int>, int>> arms; // inel → (candidații, mască de părți: 1 = +, 2 = −)
			for (const auto& s : strokes) {
				if (!cand[s.id] || ladder[s.id] || s.closed || s.ends.size() != 2) continue;
				const auto cs = contactsOf(s);
				if (cs.empty()) continue;
				const auto pos = posOf(s);
				const double L = pos.back();
				std::map<int, std::pair<int, int>> at; // inel → (indicele minim, maxim al contactelor)
				for (const auto& c : cs) if (c.region >= 0 && regions[c.region].ring) {
					auto it = at.find(c.region);
					if (it == at.end()) at[c.region] = {c.i, c.i}; else { it->second.first = std::min(it->second.first, c.i); it->second.second = std::max(it->second.second, c.i); }
				}
				for (const auto& kv : at) {
					const Region& R = regions[kv.first];
					auto& A = arms[kv.first];
					if (!contains(A.first, s.id)) A.first.push_back(s.id);
					auto side = [&](int n) { const double d = (nodes[n].x - R.x) * SG->n0[0] + (nodes[n].y - R.y) * SG->n0[1]; return d > 0 ? 1 : d < 0 ? 2 : 0; };
					if (pos[kv.second.first] > 0) A.second |= side(s.ends[0]);
					if (L - pos[kv.second.second] > 0) A.second |= side(s.ends[1]);
				}
			}
			bool any = false;
			for (const auto& kv : arms) {
				if (kv.second.second != 3 || kv.second.first.size() < 2 || cuspReg[kv.first]) continue;
				cuspReg[kv.first] = 1; any = true;
				for (int z : kv.second.first) cuspZ[z] = 1;
				cuspSignals.push_back(jobj({{"kind", jstr("inel-traversat")}, {"strokes", jints(kv.second.first)}, {"regions", jints({kv.first})},
					{"note", jstr("cerneala transversală pleacă din inel de ambele părți (după normala portativului): celula unei alterații, nu un cap gol; cerneala rămâne neexplicată")}}));
			}
			if (any) resetContacts();
		}
		if (!cuspSignals.empty()) resetContacts();
	}

	// (inelul mai mic decât un cap · maratonul #2) raza discului înscris în inelul UMPLUT: tot ce nu e hârtie de afară
	// (fețele închise de muchiile lui și scheletul, găsite prin umplerea hârtiei din afară pe o rețea de 1 px), față de
	// marginea exterioară (punctele scheletului vecine cu hârtia de afară), plus jumătate din lățimea peniței măsurată în
	// punctul de margine. Pen Test: capul gol scris în grabă închide hârtie cât să-și umple treapta; tija trasă prin el (o
	// coardă) nu-l micșorează — măsura e conturul, nu o față.
	auto ringInR = [&](const Region& R) {
		double x0 = 1e300, y0 = 1e300, x1 = -1e300, y1 = -1e300;
		for (int e : R.edges.v) { for (const auto& q : edges[e].points) { x0 = std::min(x0, q[0]); y0 = std::min(y0, q[1]); x1 = std::max(x1, q[0]); y1 = std::max(y1, q[1]); } for (int n : {edges[e].a, edges[e].b}) { x0 = std::min(x0, nodes[n].x); y0 = std::min(y0, nodes[n].y); x1 = std::max(x1, nodes[n].x); y1 = std::max(y1, nodes[n].y); } }
		if (!(x1 >= x0)) return 0.0;
		const int ox = (int)std::floor(x0) - 2, oy = (int)std::floor(y0) - 2, W = (int)std::ceil(x1) + 3 - ox, H = (int)std::ceil(y1) + 3 - oy;
		std::vector<char> g((size_t)W * H, 0);
		std::vector<std::array<double, 3>> bd;
		auto seg = [&](double ax, double ay, double bx, double by) {
			const double L = std::max(1.0, std::hypot(bx - ax, by - ay));
			for (double t = 0; t <= L; t += 0.25) { const int X = (int)std::lround(ax + (bx - ax) * t / L) - ox, Y = (int)std::lround(ay + (by - ay) * t / L) - oy; if (X >= 0 && Y >= 0 && X < W && Y < H) g[(size_t)Y * W + X] = 1; }
		};
		for (int e : R.edges.v) {
			const auto& P = edges[e].points;
			if (P.empty()) continue;
			// (muchia se leagă de nodurile ei: punctele ei nu ating mereu centrul nodului)
			for (int n : {edges[e].a, edges[e].b}) {
				const auto& N = nodes[n];
				const bool front = std::hypot(P.front()[0] - N.x, P.front()[1] - N.y) <= std::hypot(P.back()[0] - N.x, P.back()[1] - N.y);
				const auto& q = front ? P.front() : P.back();
				seg(N.x, N.y, q[0], q[1]);
			}
			for (size_t i = 0; i < P.size(); i++) {
				const double w = i < edges[e].widths.size() ? edges[e].widths[i] : 1;
				bd.push_back({P[i][0], P[i][1], w});
				if (i + 1 < P.size()) {
					const double L = std::max(1.0, std::hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]));
					for (double t = 0; t <= L; t += 0.25) { const int X = (int)std::lround(P[i][0] + (P[i + 1][0] - P[i][0]) * t / L) - ox, Y = (int)std::lround(P[i][1] + (P[i + 1][1] - P[i][1]) * t / L) - oy; g[(size_t)Y * W + X] = 1; }
				} else { const int X = (int)std::lround(P[i][0]) - ox, Y = (int)std::lround(P[i][1]) - oy; g[(size_t)Y * W + X] = 1; }
			}
		}
		std::vector<int> st{0};
		g[0] = 2;
		while (!st.empty()) {
			const int c = st.back(); st.pop_back();
			const int X = c % W, Y = c / W;
			const int nb[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
			for (const auto& d : nb) { const int a = X + d[0], b = Y + d[1]; if (a < 0 || b < 0 || a >= W || b >= H) continue; const size_t i = (size_t)b * W + a; if (!g[i]) { g[i] = 2; st.push_back((int)i); } }
		}
		// (marginea exterioară: punctele scheletului vecine cu hârtia de afară; o coardă prin inel — tija trasă prin cap —
		//  nu micșorează capul umplut)
		std::vector<std::array<double, 3>> outer;
		for (const auto& q : bd) {
			const int X = (int)std::lround(q[0]) - ox, Y = (int)std::lround(q[1]) - oy;
			bool out = false;
			for (int dy = -1; dy <= 1 && !out; dy++) for (int dx = -1; dx <= 1; dx++) { const int a = X + dx, b = Y + dy; if (a >= 0 && b >= 0 && a < W && b < H && g[(size_t)b * W + a] == 2) { out = true; break; } }
			if (out) outer.push_back(q);
		}
		double best = 0;
		for (int Y = 0; Y < H; Y++) for (int X = 0; X < W; X++) {
			if (g[(size_t)Y * W + X] == 2) continue;
			double m = 1e300;
			for (const auto& q : outer) m = std::min(m, std::hypot(X + ox - q[0], Y + oy - q[1]) + q[2] / 2);
			best = std::max(best, m);
		}
		return best;
	};
	// 4. tijele
	auto& stems = C.stems;
	auto& signals = C.signals;
	std::unordered_map<int, int> stemOf;
	for (const auto& s : strokes) {
		if (isStaff(s.id) || s.closed) continue;
		if (haveFrame && !cand[s.id]) continue; // (S0) doar candidații de tijă
		if (ladder[s.id]) continue;              // scara alterației nu e tijă
		const auto cs = contactsOf(s);
		if (cs.empty()) continue;
		const auto pos = posOf(s);
		const double L = pos.back();
		int iLo = cs[0].i, iHi = cs[0].i;
		for (const auto& c : cs) { iLo = std::min(iLo, c.i); iHi = std::max(iHi, c.i); }
		const double arm[2] = {pos[iLo], L - pos[iHi]};
		if (!(arm[0] > 0) && !(arm[1] > 0)) {
			// (SENS, pilotul P5-STEMS, aprobat 2026-12-11) regiuni la ambele capete: tija rămâne cerneală de tijă, fără capăt
			// liber și FĂRĂ cap atașat; care capăt e capul nu se decide — regiunile sunt numite doar în semnal (Stratul 4 vede
			// o tijă fără cap: nicio afirmație). (SENSD, runda F8d) Dacă ACEEAȘI regiune stă la ambele capete, trăsătura e o
			// bucată din conturul ei (o buclă), nu o tijă, și se lasă ca înainte. Numai incidență.
			bool same = false;
			for (const auto& c0 : cs) if (!(pos[c0.i] > 0)) for (const auto& c1 : cs) if (!(L - pos[c1.i] > 0) && c1.region == c0.region) same = true;
			if (same) continue;
			if (haveFrame) {
				// (SENS-mărime · sprint MUSCIMA) capul = capătul cu o regiune de mărimea unui cap — inel, ori masă cu raza
				// discului înscris ≥ 0,2 S (S al portativului, calibrat pe pagină; un cap umple o treaptă): când EXACT un capăt
				// are una, sensul e decis (celălalt capăt — joncțiunea steagului, colțul grinzii — devine partea liberă)
				const int kk = provK((nodes[s.ends[0]].x + nodes[s.ends[1]].x) / 2, (nodes[s.ends[0]].y + nodes[s.ends[1]].y) / 2);
				if (kk >= 0) {
					const double S = SG->staves[kk].S;
					// (inelul: e de mărimea unui cap doar dacă e conturul lui propriu — niciun alt candidat nu-i atinge nodurile, iar
					//  marginea lui nu e făcută și din cerneala acestei tije; altfel e celula dintre tije și grinzi, ori bucla unui
					//  steag care se întoarce în tijă — hârtie închisă de cerneala altor simboluri, nu un cap — și dacă forma lui
					//  umplută cuprinde, ca masa, un disc de 0,2 S (`ringInR`, maratonul #2: bucla mică de la capătul tijei pe o
					//  linie ori în colțul grinzii nu e un cap))
					auto ownRing = [&](const Region& R) {
						for (int e : s.edges) if (R.edges.has(e)) return false;
						for (int n : R.nodes) for (int z : strokesAt[n]) if (z != s.id && cand[z]) return false;
						return true;
					};
					auto headLike = [&](int r) { if (r < 0) return false; const Region& R = regions[r]; if (R.ring) return ownRing(R) && ringInR(R) >= 0.2 * S; if (R.mass < 0) return false; double rm = 0; for (const auto& lb : masses[R.mass].lobes) rm = std::max(rm, lb.r); return rm >= 0.2 * S; };
					bool hl[2] = {false, false};
					for (const auto& c : cs) { if (!(pos[c.i] > 0) && headLike(c.region)) hl[0] = true; if (!(L - pos[c.i] > 0) && headLike(c.region)) hl[1] = true; }
					// (sensul din grindă · sprint MUSCIMA) ambele capete au o regiune de mărimea unui cap: capătul din a cărui
					// regiune (inel inclus — grinda trasă dublu închide hârtie la joncțiune) cerneala care nu e rând ori candidat
					// ajunge la ALT candidat e colțul grinzii (C4, aici și pentru inele); capul e celălalt capăt — doar dacă
					// exact un capăt ajunge, iar regiunile capului sunt cele care nu ajung
					int rc[2] = {0, 0};
					if (hl[0] && hl[1]) for (const auto& c : cs) {
						if (c.region < 0) continue;
						const bool r = reachesOther(c.region, s.id, false, true);
						if (!(pos[c.i] > 0) && r) rc[0] = 1;
						if (!(L - pos[c.i] > 0) && r) rc[1] = 1;
					}
					const bool byBeam = hl[0] == hl[1] && rc[0] != rc[1];
					const int he = byBeam ? (rc[0] ? 1 : 0) : hl[0] ? 0 : 1;
					std::vector<int> hr;
					int lo = -1, hi = -1;
					if (hl[0] != hl[1] || byBeam) for (const auto& c : cs) { const bool atHead = he == 0 ? !(pos[c.i] > 0) : !(L - pos[c.i] > 0); if (!atHead || !headLike(c.region)) continue; if (byBeam && reachesOther(c.region, s.id, false, true)) continue; if (!contains(hr, c.region)) hr.push_back(c.region); if (lo < 0 || c.i < lo) lo = c.i; if (hi < 0 || c.i > hi) hi = c.i; }
					if (lo >= 0) {
						CoreStem st;
						st.id = (int)stems.size(); st.stroke = s.id; st.pos = pos; st.free = 1 - he;
						st.regions = hr;
						st.iLo = lo; st.iHi = hi;
						if (byBeam) signals.push_back(jobj({{"kind", jstr("sens-din-grindă")}, {"stems", jints({st.id})}, {"regions", jints(st.regions)}, {"note", jstr("regiuni de mărimea unui cap la ambele capete; din regiunea unui singur capăt (inel inclus) cerneala ajunge la alt candidat de tijă — colțul grinzii; capul e celălalt capăt")}}));
						else signals.push_back(jobj({{"kind", jstr("sens-din-mărime")}, {"stems", jints({st.id})}, {"regions", jints(st.regions)}, {"note", jstr("regiuni la ambele capete; doar capătul capului are o regiune de mărimea unui cap (inel ori raza înscrisă ≥ 0,2 S)")}}));
						stemOf[s.id] = st.id;
						stems.push_back(std::move(st));
						continue;
					}
				}
			}
			CoreStem st;
			st.id = (int)stems.size(); st.stroke = s.id; st.pos = pos; st.free = -1; st.iLo = iLo; st.iHi = iHi;
			std::vector<int> rs;
			for (const auto& c : cs) if (!contains(rs, c.region)) rs.push_back(c.region);
			signals.push_back(jobj({{"kind", jstr("sens-tijă-nedecis")}, {"stems", jints({st.id})}, {"regions", jints(rs)}, {"note", jstr("regiuni distincte la ambele capete: tija e cerneală, capul ei nu se decide")}}));
			stemOf[s.id] = st.id;
			stems.push_back(std::move(st));
			continue;
		}
		// (capătul care poartă o altă trăsătură — nu de portativ și fără regiuni: o grindă, un steag)
		bool carries[2] = {false, false};
		for (int e = 0; e < 2; e++) for (int z : strokesAt[s.ends[e]]) if (z != s.id && !isStaff(z) && !touchesRegion(z)) { carries[e] = true; break; }
		int free;
		if (!(arm[0] > 0)) free = 1;
		else if (!(arm[1] > 0)) free = 0;
		else if (carries[0] != carries[1]) free = carries[0] ? 0 : 1;
		else free = arm[0] > arm[1] ? 0 : arm[1] > arm[0] ? 1 : -1;
		CoreStem st;
		st.id = (int)stems.size(); st.stroke = s.id; st.pos = pos; st.free = free; st.iLo = iLo; st.iHi = iHi;
		for (const auto& c : cs) if (!contains(st.regions, c.region)) st.regions.push_back(c.region);
		if (free < 0) signals.push_back(jobj({{"kind", jstr("sens-tijă-nedecis")}, {"stems", jints({st.id})}}));
		stemOf[s.id] = st.id;
		stems.push_back(std::move(st));
	}
	const size_t coreStems = stems.size(); // tijele pasului 4 (din contactele cu regiunile), înaintea regulilor prin gol

	// (tija din grindă · sprint MUSCIMA, Blocul 3) Grinda e definită de legătura ei topologică între capetele tijelor
	// (CLAUDE.md §3). Un candidat de tijă fără regiune A e tijă dacă:
	//   (i)   un capăt al lui e atins de un lanț de bucăți de grindă (trăsături nici rând, nici tijă, nici candidat, fără
	//         regiune, legate prin noduri comune) care mai atinge partea liberă a unei tije ori capătul altui candidat fără
	//         regiune — toate prinderile lanțului de ACEEAȘI parte după normala portativului (capătul de sus ori de jos);
	//   (ii)  A se termină în nodul prinderii: acolo nu continuă nicio altă trăsătură transversală ori candidat (diezul:
	//         verticala trece prin încrucișare);
	//   (iii) doar UN capăt al lui A e prins (arcele unui inel deschis sunt prinse la ambele capete);
	//   (iv)  la celălalt capăt (capul), o masă la ≤ ½ S (S al portativului, calibrat pe pagină — mandatul §7): golul de hârtie
	//         dintre tija scrisă în grabă și capul ei; masa nu e colț, vârf comun, atinsă direct de un candidat ori deja capul
	//         altei tije. Fără masă, A nu devine tijă (o tijă fără cap ar bloca măsura).
	// Semnalul `tijă-din-grindă` {stems, regions} numește tija și capul legat prin gol.
	if (haveFrame) {
		const auto n0 = SG->n0;
		auto Vn = [&](int n) { return nodes[n].x * n0[0] + nodes[n].y * n0[1]; };
		std::vector<int> naked;
		for (const auto& s : strokes) if (cand[s.id] && !ladder[s.id] && !stemOf.count(s.id) && !s.closed && s.ends.size() == 2 && contactsOf(s).empty()) naked.push_back(s.id);
		// bucățile: nu rând, nu tijă, nu candidat, fără regiune
		std::vector<int> par(strokes.size());
		for (size_t i = 0; i < par.size(); i++) par[i] = (int)i;
		auto fr = [&](int i) { while (par[i] != i) { par[i] = par[par[i]]; i = par[i]; } return i; };
		std::vector<char> isPiece(strokes.size(), 0);
		for (const auto& b : strokes) if (!isStaff(b.id) && !stemOf.count(b.id) && !cand[b.id] && C.symStroke[b.id] < 0 && !touchesRegion(b.id) && !touchesSym(b)) isPiece[b.id] = 1;
		std::unordered_map<int, int> pAt;
		for (const auto& b : strokes) if (isPiece[b.id]) for (int n : b.nodes) { auto it = pAt.find(n); if (it != pAt.end()) par[fr(b.id)] = fr(it->second); else pAt[n] = b.id; }
		// nodul n → lanțul (rădăcina) care îl atinge
		auto chainAt = [&](int n) { auto it = pAt.find(n); return it == pAt.end() ? -1 : fr(it->second); };
		struct Att { int naked = -1, stem = -1, end = -1; int side = 0; };
		std::unordered_map<int, std::vector<Att>> att;
		for (int a : naked) for (int k = 0; k < 2; k++) {
			const int e = strokes[a].ends[k], o = strokes[a].ends[1 - k];
			bool cont = false;
			for (int z : strokesAt[e]) if (z != a && !isStaff(z) && (cand[z] || isTr[z])) { cont = true; break; }
			if (cont) continue;
			const int ch = chainAt(e);
			if (ch < 0) continue;
			att[ch].push_back(Att{a, -1, k, Vn(e) < Vn(o) ? -1 : 1});
		}
		for (const auto& st : stems) {
			if (st.free < 0) continue;
			const auto& z = strokes[st.stroke];
			if (z.ends.size() != 2) continue;
			const int fe = z.ends[st.free == 1 ? 1 : 0], he = z.ends[st.free == 1 ? 0 : 1];
			const auto& ns = z.nodes;
			std::unordered_set<int> seenCh;
			for (int i = 0; i < (int)ns.size(); i++) if (st.free == 1 ? i > st.iHi : i < st.iLo) { const int ch = chainAt(ns[i]); if (ch >= 0 && seenCh.insert(ch).second) att[ch].push_back(Att{-1, st.id, -1, Vn(fe) < Vn(he) ? -1 : 1}); }
		}
		std::unordered_map<int, int> accept; // naked → capătul liber
		std::unordered_map<int, int> nEndsAtt; // naked → câte capete prinse (de lanțuri cu ≥ 2 prinderi)
		for (auto& kv : att) if (kv.second.size() >= 2) for (const auto& x : kv.second) if (x.naked >= 0) nEndsAtt[x.naked]++;
		for (auto& kv : att) {
			const auto& A = kv.second;
			if (A.size() < 2) continue;
			bool same = true;
			for (const auto& x : A) if (x.side != A[0].side) same = false;
			if (!same) continue;
			for (const auto& x : A) if (x.naked >= 0 && !accept.count(x.naked) && nEndsAtt[x.naked] == 1) accept[x.naked] = x.end;
		}
		std::vector<int> acc;
		for (auto& kv : accept) acc.push_back(kv.first);
		std::sort(acc.begin(), acc.end());
		std::vector<char> usedReg(regions.size(), 0);
		for (const auto& st : stems) for (int r : st.regions) usedReg[r] = 1;
		for (int a : acc) {
			const int fe = accept[a], h = strokes[a].ends[1 - fe];
			const int k = provK(nodes[h].x, nodes[h].y);
			if (k < 0) continue;
			const double S = SG->staves[k].S, x = nodes[h].x, y = nodes[h].y;
			int rBest = -1;
			double dBest = 1e300;
			for (const auto& R : regions) {
				if (R.ring || R.frame || cornerReg[R.id] || cuspReg[R.id] || directByCand[R.id] || usedReg[R.id]) continue;
				if (js::abs(R.x - x) > 3 * S || js::abs(R.y - y) > 3 * S) continue;
				double d = 1e300;
				for (const auto& q : R.runs) { const double dx = x < q[1] ? q[1] - x : x > q[2] ? x - q[2] : 0; d = std::min(d, std::hypot(dx, q[0] - y)); }
				if (d <= S / 2 && d < dBest) { dBest = d; rBest = R.id; }
			}
			if (rBest < 0) continue;
			usedReg[rBest] = 1;
			CoreStem st;
			st.id = (int)stems.size(); st.stroke = a; st.pos = posOf(strokes[a]); st.free = fe;
			st.iLo = st.iHi = st.free == 1 ? 0 : (int)st.pos.size() - 1;
			st.regions.push_back(rBest);
			signals.push_back(jobj({{"kind", jstr("tijă-din-grindă")}, {"stems", jints({st.id})}, {"regions", jints({rBest})}, {"note", jstr("candidat fără regiune prins de grindă la un capăt; capul: masa de la ≤ ½ S de celălalt capăt (gol de hârtie)")}}));
			stemOf[a] = st.id;
			stems.push_back(std::move(st));
		}
	}

	// (tija curată cu cap prin gol · sprint MUSCIMA, Blocul 3) Un candidat de tijă fără regiune A e tijă dacă:
	//   (i)   e curat: în nodurile lui interioare nu-l atinge nicio trăsătură transversală, niciun alt candidat și nicio
	//         trăsătură cu regiune — doar rânduri ori trăsături de-a lungul portativului fără regiune (o linie suplimentară,
	//         o grindă care o traversează);
	//   (ii)  la exact UN capăt stă o masă la ≤ ½ S (S al portativului, calibrat pe pagină — mandatul §7): golul de hârtie
	//         dintre tija scrisă în grabă și capul ei — capătul acela e un vârf liber (în afara rândurilor nu-l atinge nimic:
	//         arcul unui contur de cap continuă în celălalt arc); dacă ambele capete au o asemenea masă, sensul nu se decide
	//         și A rămâne în afară;
	//   (iii) masa are mărimea unui cap: raza discului înscris ≥ 0,2 S (un cap umple o treaptă; punctele, petele și capetele
	//         de pauză sunt mai mici — pe V1 capetele găsite au p10 = 0,23 S); nu e colț, vârf comun, atinsă direct de un
	//         candidat ori capul altei tije.
	// Semnalul `tijă-curată-gol` {stems, heads, note}.
	if (haveFrame) {
		std::vector<char> usedReg(regions.size(), 0);
		for (const auto& st : stems) for (int r : st.regions) usedReg[r] = 1;
		for (const auto& s : strokes) {
			if (!cand[s.id] || ladder[s.id] || stemOf.count(s.id) || s.closed || s.ends.size() != 2 || !contactsOf(s).empty()) continue;
			bool clean = true;
			for (size_t i = 1; i + 1 < s.nodes.size() && clean; i++) for (int z : strokesAt[s.nodes[i]]) if (z != s.id && !isStaff(z) && (cand[z] || isTr[z] || touchesRegion(z))) { clean = false; break; }
			if (!clean) continue;
			int got[2] = {-1, -1};
			double gd[2] = {1e300, 1e300};
			for (int k = 0; k < 2; k++) {
				const int h = s.ends[k];
				bool tip = true;
				for (int z : strokesAt[h]) if (z != s.id && !isStaff(z)) { tip = false; break; }
				if (!tip) continue;
				const int kk = provK(nodes[h].x, nodes[h].y);
				if (kk < 0) continue;
				const double S = SG->staves[kk].S, x = nodes[h].x, y = nodes[h].y;
				for (const auto& R : regions) {
					if (R.ring || R.frame || cornerReg[R.id] || cuspReg[R.id] || directByCand[R.id] || usedReg[R.id]) continue;
					if (js::abs(R.x - x) > 3 * S || js::abs(R.y - y) > 3 * S) continue;
					double rm = 0;
					for (const auto& lb : masses[R.mass].lobes) rm = std::max(rm, lb.r);
					if (rm < 0.2 * S) continue;
					double d = 1e300;
					for (const auto& q : R.runs) { const double dx = x < q[1] ? q[1] - x : x > q[2] ? x - q[2] : 0; d = std::min(d, std::hypot(dx, q[0] - y)); }
					if (d <= S / 2 && d < gd[k]) { gd[k] = d; got[k] = R.id; }
				}
			}
			if ((got[0] >= 0) == (got[1] >= 0)) continue;
			const int k = got[0] >= 0 ? 0 : 1, best = got[k];
			usedReg[best] = 1;
			CoreStem st;
			st.id = (int)stems.size(); st.stroke = s.id; st.pos = posOf(s); st.free = 1 - k;
			st.iLo = st.iHi = k == 0 ? 0 : (int)st.pos.size() - 1;
			st.regions.push_back(best);
			signals.push_back(jobj({{"kind", jstr("tijă-curată-gol")}, {"stems", jints({st.id})}, {"regions", jints({best})}, {"note", jstr("candidat curat fără regiune; capul: masa de mărimea unui cap de la ≤ ½ S de un singur capăt (gol de hârtie)")}}));
			stemOf[s.id] = st.id;
			stems.push_back(std::move(st));
		}
	}

	// (capul prin gol: bucata separată · sprint MUSCIMA) Capul plin scris în grabă — liniuță, mâzgălitură, pată subțire — e
	// adesea despărțit de tija lui printr-un gol de hârtie. O BUCATĂ = o componentă de cerneală fără rânduri (trăsăturile
	// ne-rând legate prin noduri comune, cu masele lor). Un candidat de tijă A fără regiune, curat (ca la tija curată cu cap
	// prin gol), care nu are forma barei (capete libere, poziții monotone de la un spațiu exterior la celălalt: decide regula
	// barei din pasul 7) și nu e el însuși o bucată bună (două liniuțe: nu se știe care e tija), își ia capul în bucata D dacă:
	//   (i)   D e bună: nu conține tijă, scară, vârf comun, inel ori trăsătură închisă, nici masă folosită / colț / cu gaură;
	//         D marchează o singură poziție dar își acoperă treapta: linia ei de mijloc (scheletul trăsăturilor, pixelii
	//         masei) |Δpoz| < 1, cerneala ei |Δpoz| ≥ ½ (poz în S pe portativul ei; cerneala trăsăturilor = scheletul ±
	//         jumătate din lățimea peniței măsurată în fiecare punct — o linie suplimentară, un punct, un tenuto nu acoperă o
	//         treaptă; un cap nu trece de două trepte, ca brațul liniei suplimentare); D e mai mică decât tija: diagonala ei în cadrul θ < coarda lui A; D are trăsături ori o singură
	//         masă (nu amândouă);
	//   (ii)  ORDINEA pe axa lui A (capătul celălalt → vârful h): toată cerneala lui D stă dincolo de h — tija se termină în
	//         cap; becarul, legato-ul, litera de lângă un cap îl au alături, nu în prelungire;
	//   (iii) h e un vârf liber și golul de hârtie de la h la cerneala lui D e mai scurt decât tija însăși (capul e mai
	//         aproape de tija lui decât e ea de lungă) — nicio mărime în pixeli ori în S. Vârful e liber dacă, în afara
	//         rândurilor, îl ating cel mult PINTENI: trăsături deschise fără regiune, nu candidați, al căror celălalt capăt nu
	//         atinge altă cerneală decât rânduri și care rămân în treapta lor (|Δpoz| < ½, ca la (P)): cârligul peniței la
	//         ridicare face parte din tijă, nu e un simbol (un steag, o grindă, un legato pleacă mai departe ori schimbă
	//         treapta);
	//   (iv)  RECIPROC: D e bucata validă cea mai apropiată de h, iar h e vârful valid cel mai apropiat de D; un singur capăt
	//         al lui A își ia astfel capul.
	// Capul: masa unică a lui D (regiunea ei), ori D ca regiune-liniuță (Region.dash: punctele, muchiile și nodurile
	// trăsăturilor, ca un inel; plină — nu mărginește hârtie). Invariantul: incidența (izolarea bucății), ordinea pe axa
	// tijei, poziția discretă pe portativ și comparația bucată ↔ tijă; Stratul 3. Semnalul `cap-prin-gol` {stems, regions}.
	// (sensul răsturnat) O tijă a pasului 4 al cărei cap a fost ales DOAR din pete mai mici decât un cap — toate regiunile ei
	// sunt mase cu raza discului înscris < 0,2 S (S al portativului, calibrat pe pagină; aceeași măsură ca la SENS-mărime:
	// pata joncțiunii grindă–tijă, a unui steag ori a unei bucle de tijă), ori INELE (maratonul #2) a căror formă umplută nu
	// cuprinde nici ea un disc de 0,2 S (bucla mică din colțul grindă–tijă ori a unui steag, citită drept cap gol; măsura:
	// `ringInR`, conturul exterior al inelului umplut) — ori din COLȚURI DE GRINDĂ (sprint MUSCIMA: din
	// masă, doar prin trăsături netransversale, se ajunge la alt candidat — `reachesOther` cu `beamOnly`; C4 cere regiuni la
	// ambele capete, aici capătul liber n-are încă una) — e tratată ca A la capătul ei liber: dacă acolo D îndeplinește
	// (i)–(iv), D devine capul ei, sensul se răstoarnă, iar petele / colțurile rămân cerneală neexplicată. Semnalul
	// `cap-prin-gol-sens` {stems, regions, masses: masele petelor lăsate}; la capul lipit, `cap-lipit-sens`.
	std::vector<char> dashZ(strokes.size(), 0);
	if (haveFrame) {
		const auto d0 = SG->d0, n0 = SG->n0;
		const int NS = (int)strokes.size();
		std::vector<int> par(NS + masses.size());
		for (size_t i = 0; i < par.size(); i++) par[i] = (int)i;
		auto fr = [&](int i) { while (par[i] != i) { par[i] = par[par[i]]; i = par[i]; } return i; };
		auto un = [&](int a, int b) { a = fr(a); b = fr(b); if (a != b) par[a] = b; };
		std::unordered_map<int, int> zAt;
		for (const auto& s : strokes) if (!isStaff(s.id)) for (int n : s.nodes) {
			auto it = zAt.find(n);
			if (it != zAt.end()) un(s.id, it->second); else zAt[n] = s.id;
			for (int m : nodes[n].masses) un(s.id, NS + m);
		}
		std::vector<char> usedRegD(regions.size(), 0);
		for (const auto& st : stems) for (int r : st.regions) usedRegD[r] = 1;
		struct Piece { std::vector<int> zs, ms; bool bad = false, spurred = false; double mdg = 0; std::vector<Pair> pts; std::vector<double> ws, hc; double x0 = 1e300, y0 = 1e300, x1 = -1e300, y1 = -1e300, pLo = 1e300, pHi = -1e300, uLo = 1e300, uHi = -1e300, vLo = 1e300, vHi = -1e300; };
		std::map<int, Piece> pcs;
		auto addPt = [&](Piece& c, double x, double y, double w, double hc) { c.pts.push_back(Pair{{x, y}}); c.ws.push_back(w); c.hc.push_back(hc); c.x0 = std::min(c.x0, x); c.y0 = std::min(c.y0, y); c.x1 = std::max(c.x1, x); c.y1 = std::max(c.y1, y); };
		for (const auto& s : strokes) {
			if (isStaff(s.id)) continue;
			Piece& c = pcs[fr(s.id)];
			c.zs.push_back(s.id);
			if (stemOf.count(s.id) || ladder[s.id] || cuspZ[s.id] || s.closed) c.bad = true;
			for (int n : s.nodes) if (ringAt.count(n)) c.bad = true;
			for (int e : s.edges) for (size_t i = 0; i < edges[e].points.size(); i++) addPt(c, edges[e].points[i][0], edges[e].points[i][1], i < edges[e].widths.size() ? edges[e].widths[i] : 1, i < edges[e].widths.size() ? edges[e].widths[i] / 2 : 0);
		}
		for (const auto& M : masses) {
			Piece& c = pcs[fr(NS + M.id)];
			c.ms.push_back(M.id);
			auto it = regOfMass.find(M.id);
			if (it == regOfMass.end() || usedRegD[it->second] || cornerReg[it->second] || cuspReg[it->second] || regions[it->second].holes > 0) c.bad = true;
			for (const auto& q : M.runs) for (double x = q[1]; x <= q[2]; x += 1) addPt(c, x, q[0], 1, 0);
		}
		std::vector<int> good;
		for (auto& kv : pcs) {
			Piece& c = kv.second;
			if (c.bad || c.pts.empty()) { c.bad = true; continue; }
			const int k = provK((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2);
			if (k < 0) { c.bad = true; continue; }
			const GStaff& St = SG->staves[k];
			// (poziția: linia de mijloc a trăsăturilor ori pixelii masei; acoperirea treptei: CERNEALA — la trăsături, fiecare punct
			//  ± jumătate din lățimea peniței măsurată acolo, pe normală; pixelii masei sunt deja cerneală)
			double iLo = 1e300, iHi = -1e300;
			for (size_t qi = 0; qi < c.pts.size(); qi++) {
				const auto& q = c.pts[qi];
				const double U = q[0] * d0[0] + q[1] * d0[1], V = q[0] * n0[0] + q[1] * n0[1], p = staffPosProv(St, U, V);
				c.pLo = std::min(c.pLo, p); c.pHi = std::max(c.pHi, p); c.uLo = std::min(c.uLo, U); c.uHi = std::max(c.uHi, U); c.vLo = std::min(c.vLo, V); c.vHi = std::max(c.vHi, V);
				for (double dv : {-c.hc[qi], c.hc[qi]}) { const double pi = staffPosProv(St, U, V + dv); iLo = std::min(iLo, pi); iHi = std::max(iHi, pi); }
			}
			const double dp = c.pHi - c.pLo;
			// (pata cu pintenii ei rămâne pată · sprint MUSCIMA) O bucată cu O singură masă și cu trăsături care sunt toate PINTENI —
			//  deschise, nu candidați, nu simbol / scară / vârf comun, fiecare rămasă în treapta ei (|Δpoz| < ½ pe scheletul ei, ca
			//  la (P)) și cu cerneala (scheletul ± jumătate din lățimea măsurată în punct) neieșită din pată pe normala portativului
			//  — e capul-pată cu firele de schelet ale conturului ori cu linia (de portativ, suplimentară) care îl taie, nu o
			//  mâzgălitură din trăsături. De-a lungul portativului pintenul e liber: linia suplimentară trece dincolo de cap.
			//  §5 · invariantul: incidența (bucata = componenta de cerneală fără rânduri) și poziția discretă pe portativ; Pen
			//  Test: pata plină scrisă în grabă își păstrează identitatea oricâte firicele îi lasă scheletul pe margine; nicio
			//  mărime în pixeli; Stratul 3.
			if (c.ms.size() == 1 && !c.zs.empty()) {
				bool spurs = true;
				double mu0 = 1e300, mu1 = -1e300, mv0 = 1e300, mv1 = -1e300; // cutia masei în cadrul θ
				for (const auto& M : masses) if (M.id == c.ms[0]) for (const auto& q : M.runs) for (double x : {q[1], q[2]}) { const double U = x * d0[0] + q[0] * d0[1], V = x * n0[0] + q[0] * n0[1]; mu0 = std::min(mu0, U); mu1 = std::max(mu1, U); mv0 = std::min(mv0, V); mv1 = std::max(mv1, V); }
				for (int z : c.zs) {
					const Stroke& Z = strokes[z];
					if (cand[z] || C.symStroke[z] >= 0 || Z.closed || Z.ends.size() != 2 || ladder[z] || cuspZ[z]) { spurs = false; break; }
					double lo = 1e300, hi = -1e300;
					for (int e : Z.edges) for (size_t i = 0; i < edges[e].points.size(); i++) {
						const auto& q = edges[e].points[i];
						const double U = q[0] * d0[0] + q[1] * d0[1], V = q[0] * n0[0] + q[1] * n0[1], hw = i < edges[e].widths.size() ? edges[e].widths[i] / 2 : 0;
						const double pz = staffPosProv(St, U, V); lo = std::min(lo, pz); hi = std::max(hi, pz);
						if (V + hw < mv0 || V - hw > mv1) spurs = false;
					}
					if (!(hi - lo < 0.5)) { spurs = false; break; }
				}
				c.spurred = spurs;
				c.mdg = std::hypot(mu1 - mu0, mv1 - mv0); // mărimea capului = a petei, nu a pintenilor ori a liniei suplimentare
			}
			// (linia de mijloc a petei) La trăsături, „o singură poziție” se judecă pe schelet (cerneala minus penița). Analogul la
			//  o pată: întinderea cernelii ei pe normală MINUS diametrul celui mai mare disc înscris al ei (lobul cel mai mare) —
			//  o pată rotundă, oricât de groasă, marchează o singură poziție; o dâră lungă peste mai multe trepte nu. Mărime
			//  proprie petei, nicio constantă de mărime a capului. Pen Test: capul plin scris gros trece ușor de un spațiu fără
			//  să-și piardă identitatea.
			double dpm = dp;
			if (c.zs.empty() || c.spurred) { double rm = 0; for (const auto& M : masses) if (M.id == c.ms[0]) for (const auto& lb : M.lobes) rm = std::max(rm, lb.r); dpm = std::max(0.0, dp - 2 * rm / St.S); }
			if (!(dpm < 1)) c.bad = true;
			else if (iHi - iLo >= 0.5 && (c.zs.empty() || c.ms.empty() || c.spurred) && (!c.zs.empty() || c.ms.size() == 1)) good.push_back(kv.first);
		}
		struct Tri { int a, k, c; double d; };
		std::vector<Tri> tris;
		// (sensul răsturnat) capătul liber al unei tije a pasului 4 cu doar pete mai mici decât un cap; −1 = nu e cazul
		auto flipEnd = [&](const Stroke& s) {
			auto it = stemOf.find(s.id);
			if (it == stemOf.end() || (size_t)it->second >= coreStems) return -1;
			const CoreStem& st0 = stems[it->second];
			const int kk = provK((nodes[s.ends[0]].x + nodes[s.ends[1]].x) / 2, (nodes[s.ends[0]].y + nodes[s.ends[1]].y) / 2);
			if (st0.free < 0 || kk < 0 || st0.regions.empty()) return -1;
			for (int r : st0.regions) {
				if (r >= 0 && regions[r].ring && !regions[r].dash && !regions[r].frame) { // (inelul mai mic decât un cap)
					if (!(ringInR(regions[r]) < 0.2 * SG->staves[kk].S)) return -1;
					continue;
				}
				if (r < 0 || regions[r].ring || regions[r].mass < 0) return -1;
				double rm = 0;
				for (const auto& lb : masses[regions[r].mass].lobes) rm = std::max(rm, lb.r);
				if (!(rm < 0.2 * SG->staves[kk].S) && !reachesOther(r, s.id, true)) return -1;
			}
			return st0.free;
		};
		// (vârful liber: în afara rândurilor îl ating cel mult pinteni în treapta lor)
		auto freeTip = [&](const Stroke& s, int h) {
			for (int z : strokesAt[h]) {
				if (z == s.id || isStaff(z)) continue;
				const Stroke& Z = strokes[z];
				if (cand[z] || C.symStroke[z] >= 0 || Z.closed || Z.ends.size() != 2 || touchesRegion(z)) return false;
				for (int e : Z.ends) if (e != h) for (int w : strokesAt[e]) if (w != z && !isStaff(w)) return false;
				const int kz = provK(nodes[h].x, nodes[h].y);
				if (kz < 0) return false;
				double lo = 1e300, hi = -1e300;
				for (int e : Z.edges) for (const auto& q : edges[e].points) {
					const double p = staffPosProv(SG->staves[kz], q[0] * d0[0] + q[1] * d0[1], q[0] * n0[0] + q[1] * n0[1]);
					lo = std::min(lo, p); hi = std::max(hi, p);
				}
				if (!(hi - lo < 0.5)) return false;
			}
			return true;
		};
		// (steagul prins sub vârf · sprint MUSCIMA) „Curat” cerea ca nicio altă trăsătură transversală / candidat / cu regiune
		//  să nu atingă nodurile interioare ale lui A (diezul, becarul: verticala trece prin încrucișări). Steagul însă e adesea
		//  prins cu un nod SUB vârful liber al tijei (T, nu încrucișare). Pentru capul la capătul k, A rămâne curat și când
		//  o SINGURĂ astfel de trăsătură Z atinge nodul interior vecin cu celălalt capăt (cel liber), iar Z se TERMINĂ acolo
		//  (unul dintre capetele ei), nu e tijă, scară, vârf comun, închisă, nu atinge regiuni, iar celălalt capăt al ei e un
		//  vârf liber (steagul se termină în hârtie; tija adevărată, împerecheată greșit de urmărirea scheletului cu „coada +
		//  steagul”, continuă în altă cerneală); vârful liber al lui A nu mai atinge nimic. §5 · invariantul: incidența (T, nu
		//  X) și ordinea pe trăsătură (ultimul nod înaintea vârfului); Pen Test: steagul tras de sub vârf e tot steag; nicio
		//  mărime. Stratul 3.
		auto cleanFor = [&](const Stroke& s, int k) {
			const int nN = (int)s.nodes.size();
			const int flagIdx = s.nodes.front() == s.ends[k] ? nN - 2 : 1;
			for (int i = 1; i + 1 < nN; i++) {
				int nOther = 0; bool okFlag = true;
				for (int z : strokesAt[s.nodes[i]]) {
					if (z == s.id || isStaff(z) || !(cand[z] || isTr[z] || touchesRegion(z))) continue;
					nOther++;
					const Stroke& Z = strokes[z];
					if (i != flagIdx || Z.closed || Z.ends.size() != 2 || (Z.ends[0] != s.nodes[i] && Z.ends[1] != s.nodes[i]) || stemOf.count(z) || touchesRegion(z) || ladder[z] || cuspZ[z]) okFlag = false;
					else if (!freeTip(Z, Z.ends[0] == s.nodes[i] ? Z.ends[1] : Z.ends[0])) okFlag = false;
				}
				if (nOther > 1 || (nOther == 1 && !okFlag)) return false;
				if (nOther == 1) for (int z : strokesAt[s.ends[1 - k]]) if (z != s.id && !isStaff(z)) return false;
			}
			return true;
		};
		for (const auto& s : strokes) {
			const int flipK = cand[s.id] && !ladder[s.id] && !s.closed && s.ends.size() == 2 ? flipEnd(s) : -1;
			if (flipK < 0 && (!cand[s.id] || ladder[s.id] || stemOf.count(s.id) || s.closed || s.ends.size() != 2 || !contactsOf(s).empty())) continue;
			const bool cleanK[2] = {cleanFor(s, 0), cleanFor(s, 1)}; // (steagul prins sub vârf)
			if (!cleanK[0] && !cleanK[1]) continue;
			const int rA = fr(s.id);
			if (!pcs[rA].bad) continue; // A e el însuși o bucată bună
			{
				// (forma barei: capete libere și poziții monotone de la un spațiu exterior la celălalt — decide regula barei)
				const int k = provK((nodes[s.ends[0]].x + nodes[s.ends[1]].x) / 2, (nodes[s.ends[0]].y + nodes[s.ends[1]].y) / 2);
				bool freeEnds = k >= 0;
				for (int h : s.ends) for (int z : strokesAt[h]) if (z != s.id && !isStaff(z)) freeEnds = false;
				if (freeEnds) {
					const GStaff& St = SG->staves[k];
					std::vector<double> ps;
					for (int n : s.nodes) ps.push_back(staffPosProv(St, nodes[n].x * d0[0] + nodes[n].y * d0[1], nodes[n].x * n0[0] + nodes[n].y * n0[1]));
					bool up = true, down = true;
					for (size_t i = 1; i < ps.size(); i++) { if (ps[i] < ps[i - 1]) up = false; if (ps[i] > ps[i - 1]) down = false; }
					const double a = std::min(ps.front(), ps.back()), b = std::max(ps.front(), ps.back());
					if ((up || down) && a <= -1.5 && a >= -2.5 && b >= 1.5 && b <= 2.5) continue;
				}
			}
			const double aL = std::hypot(nodes[s.ends[1]].x - nodes[s.ends[0]].x, nodes[s.ends[1]].y - nodes[s.ends[0]].y);
			for (int k = 0; k < 2; k++) {
				if (flipK >= 0 && k != flipK) continue;
				if (!cleanK[k]) continue;
				const int h = s.ends[k], o = s.ends[1 - k];
				if (!freeTip(s, h)) continue;
				const double x = nodes[h].x, y = nodes[h].y;
				const double vx = x - nodes[o].x, vy = y - nodes[o].y, L2 = vx * vx + vy * vy;
				if (!(L2 > 0)) continue;
				for (int r : good) {
					if (r == rA) continue;
					const Piece& c = pcs[r];
					if (x < c.x0 - aL || x > c.x1 + aL || y < c.y0 - aL || y > c.y1 + aL) continue;
					if (!((c.spurred ? c.mdg : std::hypot(c.uHi - c.uLo, c.vHi - c.vLo)) < aL)) continue;
					double d = 1e300;
					bool beyond = true;
					for (size_t i = 0; i < c.pts.size(); i++) {
						d = std::min(d, std::hypot(c.pts[i][0] - x, c.pts[i][1] - y) - c.ws[i] / 2);
						if (!(((c.pts[i][0] - nodes[o].x) * vx + (c.pts[i][1] - nodes[o].y) * vy) / L2 > 1)) beyond = false;
					}
					if (beyond && d < aL) tris.push_back(Tri{s.id, k, r, d});
				}
			}
		}
		// reciprocitatea: cea mai apropiată bucată a vârfului și cel mai apropiat vârf al bucății (la egalitate: ordinea de inserție)
		std::map<std::pair<int, int>, int> bestOfTip;
		std::map<int, int> bestOfPiece;
		for (int i = 0; i < (int)tris.size(); i++) {
			const auto key = std::make_pair(tris[i].a, tris[i].k);
			auto it = bestOfTip.find(key);
			if (it == bestOfTip.end() || tris[i].d < tris[it->second].d) bestOfTip[key] = i;
			auto jt = bestOfPiece.find(tris[i].c);
			if (jt == bestOfPiece.end() || tris[i].d < tris[jt->second].d) bestOfPiece[tris[i].c] = i;
		}
		std::vector<int> acc;
		std::map<int, int> endsOf;
		for (const auto& kv : bestOfTip) if (bestOfPiece[tris[kv.second].c] == kv.second) { acc.push_back(kv.second); endsOf[tris[kv.second].a]++; }
		std::sort(acc.begin(), acc.end());
		for (int i : acc) {
			const Tri& t = tris[i];
			if (endsOf[t.a] != 1) continue;
			const Piece& c = pcs[t.c];
			int rid;
			if (c.zs.empty() || c.spurred) rid = regOfMass[c.ms[0]];
			else {
				Region R;
				R.id = (int)regions.size(); R.ring = true; R.dash = true; R.holes = 0; R.area = 0;
				double sx = 0, sy = 0;
				for (const auto& q : c.pts) { sx += q[0]; sy += q[1]; }
				R.x = sx / c.pts.size(); R.y = sy / c.pts.size(); R.points = c.pts;
				ISet ns;
				for (int z : c.zs) { for (int e : strokes[z].edges) R.edges.add(e); for (int n : strokes[z].nodes) ns.add(n); dashZ[z] = 1; }
				R.nodes = ns.v;
				regions.push_back(std::move(R));
				cornerReg.push_back(0); cuspReg.push_back(0); symReg.push_back(0); directByCand.push_back(0);
				rid = regions.back().id;
			}
			if (stemOf.count(t.a)) { // (sensul răsturnat) petele nu mai sunt capul tijei
				CoreStem& sx = stems[stemOf[t.a]];
				std::vector<int> dropped; for (int r : sx.regions) dropped.push_back(regions[r].mass); // (masele petelor lăsate, ca în G.unexplained)
				sx.regions.assign(1, rid); sx.free = 1 - t.k;
				sx.iLo = sx.iHi = t.k == 0 ? 0 : (int)sx.pos.size() - 1;
				signals.push_back(jobj({{"kind", jstr("cap-prin-gol-sens")}, {"stems", jints({sx.id})}, {"regions", jints({rid})}, {"masses", jints(dropped)}, {"note", jstr("tija avea doar pete mai mici decât un cap (raza înscrisă < 0,2 S); capul: bucata separată de dincolo de vârful ei liber — sensul se răstoarnă")}}));
				continue;
			}
			const Stroke& As = strokes[t.a];
			CoreStem st;
			st.id = (int)stems.size(); st.stroke = t.a; st.pos = posOf(As); st.free = 1 - t.k;
			st.iLo = st.iHi = t.k == 0 ? 0 : (int)st.pos.size() - 1;
			st.regions.push_back(rid);
			{
				// (COTUL, și la tija cu cap prin gol · „trăsătura care cotește se taie la cot”) Aceeași regulă ca la tija din punte,
				//  pe scheletul trăsăturii: dacă axa se depărtează de coarda dintre capete cu mai mult decât lățimea proprie a
				//  trăsăturii (mediana lățimilor măsurate pe schelet), tija e bucata de la capătul liber până la cot — dacă e ea
				//  însăși dreaptă (aceeași măsură) și candidat ((T) și (P) pe coarda ei), iar bucata de la cot până la vârf NU
				//  mai e candidat pe coarda ei (nu mai traversează ori nu mai schimbă treapta): ciocul peniței de lângă cap.
				//  O bucată care încă traversează trepte e tot tijă — tija curbată rămâne întreagă, nu se taie nimic. Capul
				//  rămâne bucata de dincolo de vârf; cotul schimbă doar geometria tijei (`CoreStem.cut`). Nicio lungime, niciun
				//  unghi, niciun pixel.
				std::vector<Pair> ax; std::vector<double> wsA;
				for (size_t i = 0; i < As.edges.size() && i < As.nodes.size(); i++) {
					const auto& E = edges[As.edges[i]];
					if (E.points.empty()) continue;
					const auto& n0p = nodes[As.nodes[i]];
					const bool fwd = std::hypot(E.points.front()[0] - n0p.x, E.points.front()[1] - n0p.y) <= std::hypot(E.points.back()[0] - n0p.x, E.points.back()[1] - n0p.y);
					for (size_t q = 0; q < E.points.size(); q++) { const size_t j = fwd ? q : E.points.size() - 1 - q; ax.push_back(Pair{{E.points[j][0], E.points[j][1]}}); if (j < E.widths.size()) wsA.push_back(E.widths[j]); }
				}
				if (ax.size() >= 3 && !wsA.empty() && As.nodes.size() == As.edges.size() + 1) {
					if (As.nodes.front() != As.ends[0]) std::reverse(ax.begin(), ax.end()); // ax: de la ends[0] la ends[1]
					std::sort(wsA.begin(), wsA.end());
					const double wA = wsA[wsA.size() / 2];
					const int n = (int)ax.size(), iFree = t.k == 0 ? n - 1 : 0, iHead = t.k == 0 ? 0 : n - 1;
					const auto dev = [&](int j0, int j1, int& at) { const double cx = ax[j1][0] - ax[j0][0], cy = ax[j1][1] - ax[j0][1], cl = std::hypot(cx, cy); double best = 0; at = j0; if (!(cl > 0)) return 0.0; for (int k = j0 + 1; k < j1; k++) { const double d = js::abs((ax[k][0] - ax[j0][0]) * cy - (ax[k][1] - ax[j0][1]) * cx) / cl; if (d > best) { best = d; at = k; } } return best; };
					int bk = 0, tmp = 0;
					const auto straight = [&](int j0, int j1) { return !(dev(std::min(j0, j1), std::max(j0, j1), tmp) > wA); };
					const auto stemLike = [&](int j0, int j1) { // (T), (P) pe coarda j0–j1
						const double ax0 = ax[j0][0], ay0 = ax[j0][1], bx = ax[j1][0], by = ax[j1][1];
						const double du = (bx - ax0) * d0[0] + (by - ay0) * d0[1], dv = (bx - ax0) * n0[0] + (by - ay0) * n0[1];
						const int ks = provK((ax0 + bx) / 2, (ay0 + by) / 2);
						return ks >= 0 && js::abs(dv) > js::abs(du) && js::abs(staffPosProv(SG->staves[ks], ax0 * d0[0] + ay0 * d0[1], ax0 * n0[0] + ay0 * n0[1]) - staffPosProv(SG->staves[ks], bx * d0[0] + by * d0[1], bx * n0[0] + by * n0[1])) >= 0.5;
					};
					if (dev(0, n - 1, bk) > wA && bk > 0 && bk < n - 1 && straight(iFree, bk) && stemLike(iFree, bk) && !stemLike(bk, iHead)) { st.cut = true; st.cutX = ax[bk][0]; st.cutY = ax[bk][1]; }
				}
			}
			signals.push_back(jobj({{"kind", jstr("cap-prin-gol")}, {"stems", jints({st.id})}, {"regions", jints({rid})}, {"note", jstr("candidat curat fără regiune; capul: bucata separată de cerneală (o singură poziție, își acoperă treapta, mai mică decât tija) aflată în întregime dincolo de vârful liber, reciproc cea mai apropiată")}}));
			stemOf[t.a] = st.id;
			stems.push_back(std::move(st));
		}
		// (capul lipit · sprint MUSCIMA) Capul-liniuță scris în grabă e adesea LIPIT de vârful tijei: tija și liniuța fac un
		// cot (o trăsătură care cotește) ori o joncțiune, fără masă — L1 nu vede o regiune, iar pasul 4 nu are cap. Un candidat
		// A fără regiune, curat (ca mai sus), își ia capul în cerneala D lipită de vârful lui h dacă:
		//   (i)   D = trăsăturile ne-rând legate de h (prin noduri comune, fără A): niciun candidat, tijă, scară, vârf comun,
		//         trăsătură închisă, masă ori contact cu o regiune, nicio bucată deja folosită; D nu atinge A decât în h (o
		//         grindă duce la altă tijă, un steag ori o literă se leagă de altă cerneală); niciun inel, afară de FELIA dintre
		//         liniuța culcată pe o linie și linie — fiecare inel al nodului are pe margine cerneala unui rând (celula diezului
		//         ori a grinzilor și capul gol se închid prin cerneala lor; capul gol tăiat de o linie se oprește la (vi));
		//   (ii)  ORDINEA pe axa lui A (capătul celălalt → h): toată cerneala lui D stă dincolo de h (toleranța: jumătate din
		//         lățimea peniței în h, măsurată) — tija se termină în cap; steagul se întoarce de-a lungul tijei;
		//   (iii) D marchează o singură poziție dar își acoperă treapta: linia ei de mijloc |Δpoz| < 1, cerneala ei |Δpoz| ≥ ½
		//         (poz în S pe portativul ei; cerneala = scheletul ± jumătate din lățimea peniței măsurată în fiecare punct, pe
		//         normală; cârligul peniței rămâne în treapta lui, ca pintenii vârfului liber) și e mai mică decât tija:
		//         diagonala ei în cadrul θ < coarda lui A;
		//   (iv)  un singur capăt al lui A își ia astfel capul, iar nicio trăsătură a lui D nu e cerută de alt candidat;
		//   (v)   D PLEACĂ de la vârf: pe fiecare muchie a ei, distanța de la h nu se întoarce cu mai mult de lățimea peniței
		//         (măsurată în acel punct) — liniuța se depărtează de tijă, bucla unui cap gol se întoarce spre ea;
		//   (vi)  capetele depărtate ale lui D stau în hârtie: un capăt pe un rând poate continua ascuns în cerneala liniei
		//         (peretele unei bucle deschise, D9: P4c) — întinderea și umplerea capului nu se decid, deci fără citire.
		// Capul: D ca regiune-liniuță (ca la capul prin gol). Invariantul: incidența, ordinea pe axa tijei, poziția discretă pe
		// portativ și comparația D ↔ tijă; Stratul 3; mărimi: S, lățimea peniței (măsurată). Semnalul `cap-lipit` {stems, regions}.
		// (sensul răsturnat, ca la capul prin gol) A poate fi și o tijă a pasului 4 cu doar pete ori colțuri de grindă: atunci
		// doar capătul ei liber, iar D poate fi un candidat (liniuța culcată pieziș schimbă treapta) — tija e deja stabilită de
		// grindă, D rămâne mai mică, dincolo de vârf, pe o singură poziție; semnalul `cap-lipit-sens` {stems, regions, masses}.
		{
			struct Att { int a, k; std::vector<int> zs; };
			std::vector<Att> atts;
			for (const auto& s : strokes) {
				const int fK = cand[s.id] && !ladder[s.id] && !cuspZ[s.id] && !s.closed && s.ends.size() == 2 ? flipEnd(s) : -1; // (sensul răsturnat)
				if (fK < 0 && (!cand[s.id] || ladder[s.id] || cuspZ[s.id] || stemOf.count(s.id) || s.closed || s.ends.size() != 2 || !contactsOf(s).empty())) continue;
				const bool cleanK[2] = {cleanFor(s, 0), cleanFor(s, 1)}; // (steagul prins sub vârf)
				if (!cleanK[0] && !cleanK[1]) continue;
				bool strictClean = true;
				for (size_t i = 1; i + 1 < s.nodes.size() && strictClean; i++) for (int z : strokesAt[s.nodes[i]]) if (z != s.id && !isStaff(z) && (cand[z] || isTr[z] || touchesRegion(z))) { strictClean = false; break; }
				const double aL = std::hypot(nodes[s.ends[1]].x - nodes[s.ends[0]].x, nodes[s.ends[1]].y - nodes[s.ends[0]].y);
				for (int k = 0; k < 2; k++) {
					if (fK >= 0 && k != fK) continue;
					if (!cleanK[k]) continue;
					const int h = s.ends[k], o = s.ends[1 - k];
					std::vector<int> st, zs;
					std::unordered_set<int> seen;
					for (int z : strokesAt[h]) if (z != s.id && !isStaff(z)) st.push_back(z);
					if (st.empty()) continue;
					bool bad = false;
					while (!st.empty() && !bad) {
						const int z = st.back(); st.pop_back();
						if (!seen.insert(z).second) continue;
						zs.push_back(z);
						const Stroke& Z = strokes[z];
						if ((cand[z] && fK < 0) || stemOf.count(z) || ladder[z] || cuspZ[z] || Z.closed || touchesRegion(z) || dashZ[z]) { bad = true; break; }
						for (int n : Z.nodes) {
							if (ringAt.count(n)) {
								bool sliver = true; // (felia: fiecare inel al nodului are pe margine cerneala unui rând)
								for (int r : ringAt.at(n)) { bool st = false; for (int e : regions[r].edges.v) if (isStaff(strokeOf[e])) st = true; if (!st) sliver = false; }
								if (!sliver) { bad = true; break; }
							}
							if (!nodes[n].masses.empty()) { bad = true; break; }
							for (int w : strokesAt[n]) { if (w == s.id) { if (n != h) bad = true; continue; } if (isStaff(w)) continue; if (!seen.count(w)) st.push_back(w); }
						}
					}
					if (bad || zs.empty()) continue;
					// (cu steag prins sub vârf) „coada + steagul” împerecheate greșit arată la fel ca „tija + coada”; acolo capul lipit
					// trebuie să fie liniuță culcată, nu prelungirea trăsăturii: nicio trăsătură a lui D nu e transversală (T)
					if (!strictClean) { bool lying = true; for (int z : zs) if (isTr[z]) lying = false; if (!lying) continue; }
					const int kz = provK(nodes[h].x, nodes[h].y);
					if (kz < 0) continue;
					const double vx = nodes[h].x - nodes[o].x, vy = nodes[h].y - nodes[o].y, L2 = vx * vx + vy * vy;
					if (!(L2 > 0)) continue;
					const double tol = nodes[h].width / 2 / std::sqrt(L2);
					// (iii) poziția: linia de mijloc a lui D (scheletul) rămâne într-o singură poziție; acoperirea treptei: CERNEALA lui
					//       D, nu scheletul — fiecare punct ± jumătate din lățimea peniței măsurată acolo, pe normala portativului
					double pLo = 1e300, pHi = -1e300, uLo = 1e300, uHi = -1e300, vLo = 1e300, vHi = -1e300, iLo = 1e300, iHi = -1e300;
					bool beyond = true;
					for (int z : zs) for (int e : strokes[z].edges) for (size_t qi = 0; qi < edges[e].points.size(); qi++) {
						const auto& q = edges[e].points[qi];
						const double U = q[0] * d0[0] + q[1] * d0[1], V = q[0] * n0[0] + q[1] * n0[1], p = staffPosProv(SG->staves[kz], U, V);
						pLo = std::min(pLo, p); pHi = std::max(pHi, p); uLo = std::min(uLo, U); uHi = std::max(uHi, U); vLo = std::min(vLo, V); vHi = std::max(vHi, V);
						const double hw = (qi < edges[e].widths.size() ? edges[e].widths[qi] : 0) / 2;
						for (double dv : {-hw, hw}) { const double pi = staffPosProv(SG->staves[kz], U, V + dv); iLo = std::min(iLo, pi); iHi = std::max(iHi, pi); }
						if (!(((q[0] - nodes[o].x) * vx + (q[1] - nodes[o].y) * vy) / L2 >= 1 - tol)) beyond = false;
					}
					if (!beyond || !(iHi - iLo >= 0.5 && pHi - pLo < 1) || !(std::hypot(uHi - uLo, vHi - vLo) < aL)) continue;
					// (v) plecarea de la vârf: pe fiecare muchie a lui D, distanța de la h nu se întoarce cu mai mult de lățimea peniței
					//     (măsurată în acel punct) sub cea mai mare atinsă — ori, parcursă invers, peste cea mai mică
					bool away = true;
					for (int z : zs) for (int e : strokes[z].edges) {
						const auto& P = edges[e].points;
						bool inc = true, dec = true;
						double mx = -1e300, mn = 1e300;
						for (size_t i = 0; i < P.size(); i++) {
							const double d = std::hypot(P[i][0] - nodes[h].x, P[i][1] - nodes[h].y), w = i < edges[e].widths.size() ? edges[e].widths[i] : 1;
							if (d < mx - w) inc = false;
							if (d > mn + w) dec = false;
							mx = std::max(mx, d); mn = std::min(mn, d);
						}
						if (!inc && !dec) away = false;
					}
					// (vi) capetele depărtate ale lui D stau în hârtie: un capăt pe un rând poate continua ascuns în cerneala liniei
					//      (peretele unei bucle deschise, D9) — întinderea și umplerea capului nu se decid, deci fără citire
					for (int z : zs) for (int n : strokes[z].ends) if (n != h) for (int w : strokesAt[n]) if (w != z && std::find(zs.begin(), zs.end(), w) == zs.end()) away = false;
					if (!away) continue;
					std::sort(zs.begin(), zs.end());
					atts.push_back(Att{s.id, k, zs});
				}
			}
			std::map<int, int> endsOfA, claims;
			for (const auto& t : atts) { endsOfA[t.a]++; for (int z : t.zs) claims[z]++; }
			for (const auto& t : atts) {
				if (endsOfA[t.a] != 1) continue;
				bool shared = false;
				for (int z : t.zs) if (claims[z] != 1) shared = true;
				if (shared) continue;
				Region R;
				R.id = (int)regions.size(); R.ring = true; R.dash = true; R.holes = 0; R.area = 0;
				double sx = 0, sy = 0; size_t np = 0;
				ISet ns;
				for (int z : t.zs) { for (int e : strokes[z].edges) { R.edges.add(e); for (const auto& q : edges[e].points) { R.points.push_back(Pair{{q[0], q[1]}}); sx += q[0]; sy += q[1]; np++; } } for (int n : strokes[z].nodes) ns.add(n); dashZ[z] = 1; }
				R.x = sx / np; R.y = sy / np; R.nodes = ns.v;
				regions.push_back(std::move(R));
				cornerReg.push_back(0); cuspReg.push_back(0); symReg.push_back(0); directByCand.push_back(0);
				const int rid = regions.back().id;
				if (stemOf.count(t.a)) { // (sensul răsturnat) petele ori colțurile nu mai sunt capul tijei
					CoreStem& sx = stems[stemOf[t.a]];
					std::vector<int> dropped; for (int r : sx.regions) dropped.push_back(regions[r].mass);
					sx.regions.assign(1, rid); sx.free = 1 - t.k;
					sx.iLo = sx.iHi = t.k == 0 ? 0 : (int)sx.pos.size() - 1;
					signals.push_back(jobj({{"kind", jstr("cap-lipit-sens")}, {"stems", jints({sx.id})}, {"regions", jints({rid})}, {"masses", jints(dropped)}, {"note", jstr("tija avea doar pete mai mici decât un cap ori colțuri de grindă; capul: cerneala lipită de vârful ei liber — sensul se răstoarnă")}}));
					continue;
				}
				const Stroke& As = strokes[t.a];
				CoreStem st;
				st.id = (int)stems.size(); st.stroke = t.a; st.pos = posOf(As); st.free = 1 - t.k;
				st.iLo = st.iHi = t.k == 0 ? 0 : (int)st.pos.size() - 1;
				st.regions.push_back(rid);
				signals.push_back(jobj({{"kind", jstr("cap-lipit")}, {"stems", jints({st.id})}, {"regions", jints({rid})}, {"note", jstr("candidat curat fără regiune; capul: cerneala lipită de vârful lui, izolată în rest (celelalte capete în hârtie), în întregime dincolo de vârf și plecând de la el, pe o singură poziție care își acoperă treapta, mai mică decât tija")}}));
				stemOf[t.a] = st.id;
				stems.push_back(std::move(st));
			}
		}
		// (capul gol închis prin linie · sprint MUSCIMA) Doimea scrisă dintr-o mișcare — tija și bucla capului, „p” ori „d” — își
		// închide bucla PRIN linia portativului când arcul ei se contopește cu linia: Stratul 1 nu vede inel (muchiile de rând nu
		// închid inele: două tije între aceleași linii ar face un „inel”). O FAȚĂ de hârtie fără mase, mărginită de muchiile
		// unui SINGUR rând și, în rest, de un candidat curat fără regiune A și de un lanț D, e capul gol al lui A dacă:
		//   (i)   bucata lui A de pe față e TERMINALĂ: de la joncțiunea j cu D până la vârful h, iar h stă pe rândul feței și
		//         nu mai atinge altă cerneală; în afara lui j, A nu atinge decât rânduri;
		//   (ii)  D nu e candidat, tijă, scară, vârf comun, trăsătură închisă, liniuță deja folosită, simbol, nu atinge regiuni,
		//         mase ori alte inele; atinge A doar în j și, în rest, doar rânduri; muchiile ei din afara feței sunt muchii de
		//         rând (cerneala contopită cu linia) ori mărginesc AL DOILEA BUZUNAR: altă față fără mase, închisă de același
		//         rând și, în rest, doar de D — hârtia capului de cealaltă parte a liniei (bucla trece de linie);
		//   (iii) restul lui A (capătul celălalt → j) e încă tijă: (T) și (P) pe coarda lui; marginea feței marchează o singură
		//         poziție dar își acoperă treapta (|Δpoz| < 1 pe schelet, ≥ ½ cu cerneala, ca la capul lipit) și e mai mică
		//         decât tija rămasă (diagonala ei în cadrul θ < coarda);
		//   (iv)  un singur capăt al lui A își ia astfel capul, iar nicio muchie a lui D nu e cerută de alt candidat.
		// §5 · invariantul: incidența (față–muchii–rând), conținerea (hârtie închisă), ordinea pe trăsătura A (bucata terminală)
		// și poziția discretă pe portativ; Pen Test: bucla trasă în grabă peste o linie rămâne o buclă închisă — hârtia dinăuntru
		// e tot înconjurată de cerneală, oricât de strâmbă, de mare ori de rotită; nicio mărime în pixeli; Stratul 3.
		// Capul: regiune-inel (gol); tija se termină în j. Semnalul `cap-gol-prin-linie` {stems, regions, faces}.
		{
			struct Cl { int a, k, j; std::vector<int> es, fs; };
			std::vector<Cl> cls;
			std::unordered_map<int, std::vector<int>> facesOfEdge;
			for (const auto& F : faces) for (int e : F.edges) facesOfEdge[e].push_back(F.id);
			for (const auto& F : faces) {
				if (!F.masses.empty()) continue;
				int row = -1; bool one = true; std::vector<int> es;
				for (int e : F.edges) {
					const int z = strokeOf[e];
					if (isStaff(z)) { const int rk = rowKey(rowOfStroke[z]); if (row < 0) row = rk; else if (row != rk) one = false; }
					else if (!staffEdge(e)) es.push_back(e);
				}
				if (!one || row < 0 || es.empty()) continue;
				int a = -1; std::vector<int> zs; bool bad = false;
				for (int e : es) { const int z = strokeOf[e]; if (cand[z]) { if (a >= 0 && a != z) bad = true; a = z; } else if (std::find(zs.begin(), zs.end(), z) == zs.end()) zs.push_back(z); }
				if (bad || a < 0 || zs.empty()) continue;
				const Stroke& s = strokes[a];
				if (ladder[a] || cuspZ[a] || stemOf.count(a) || s.closed || s.ends.size() != 2 || !contactsOf(s).empty() || s.nodes.size() != s.edges.size() + 1) continue;
				for (size_t i = 0; i < s.edges.size(); i++) { const auto& E = edges[s.edges[i]]; if (!((E.a == s.nodes[i] && E.b == s.nodes[i + 1]) || (E.b == s.nodes[i] && E.a == s.nodes[i + 1]))) bad = true; }
				if (bad) continue;
				// (i) bucata terminală
				const int nE = (int)s.edges.size();
				std::vector<char> on(nE, 0); int nOn = 0;
				for (int i = 0; i < nE; i++) if (std::find(es.begin(), es.end(), s.edges[i]) != es.end()) { on[i] = 1; nOn++; }
				if (!nOn || nOn == nE || (on.front() != 0) == (on.back() != 0)) continue;
				int ji, hN;
				if (on.front()) { for (int i = 0; i < nOn; i++) if (!on[i]) bad = true; ji = nOn; hN = s.nodes.front(); }
				else { for (int i = 0; i < nOn; i++) if (!on[nE - 1 - i]) bad = true; ji = nE - nOn; hN = s.nodes.back(); }
				if (bad) continue;
				const int k = s.ends[0] == hN ? 0 : 1, h = s.ends[k], o = s.ends[1 - k], j = s.nodes[ji];
				if (h != hN) continue;
				bool onRow = false;
				for (int z : strokesAt[h]) { if (isStaff(z)) { if (rowKey(rowOfStroke[z]) == row) onRow = true; } else if (z != a) bad = true; }
				for (size_t i = 1; i + 1 < s.nodes.size() && !bad; i++) for (int z : strokesAt[s.nodes[i]]) if (z != a && !isStaff(z) && !(s.nodes[i] == j && std::find(zs.begin(), zs.end(), z) != zs.end())) bad = true;
				if (!onRow || bad) continue;
				// (ii) lanțul D
				std::vector<int> extraE, extraF;
				for (int z : zs) {
					const Stroke& Z = strokes[z];
					if (stemOf.count(z) || ladder[z] || cuspZ[z] || Z.closed || touchesRegion(z) || dashZ[z] || C.symStroke[z] >= 0) { bad = true; break; }
					for (int e : Z.edges) if (std::find(es.begin(), es.end(), e) == es.end() && !staffEdge(e)) {
						bool pocket = false; // (al doilea buzunar)
						for (int g : facesOfEdge[e]) {
							if (g == F.id || g < 0 || g >= (int)faces.size() || !faces[g].masses.empty()) continue;
							bool okG = true, rowG = false;
							for (int f : faces[g].edges) { const int zf = strokeOf[f]; if (isStaff(zf)) { if (rowKey(rowOfStroke[zf]) == row) rowG = true; else okG = false; } else if (!staffEdge(f) && std::find(zs.begin(), zs.end(), zf) == zs.end()) okG = false; }
							if (okG && rowG) { pocket = true; if (std::find(extraF.begin(), extraF.end(), g) == extraF.end()) extraF.push_back(g); }
						}
						if (pocket) { if (std::find(extraE.begin(), extraE.end(), e) == extraE.end()) extraE.push_back(e); }
						else bad = true;
					}
					for (int n : Z.nodes) {
						if (ringAt.count(n) || !nodes[n].masses.empty()) bad = true;
						for (int w : strokesAt[n]) { if (isStaff(w) || w == z || std::find(zs.begin(), zs.end(), w) != zs.end()) continue; if (w != a || n != j) bad = true; }
					}
				}
				if (bad) continue;
				// (iii) restul lui A e tijă; marginea feței: o poziție, își acoperă treapta, mai mică decât tija
				const int kz = provK(nodes[h].x, nodes[h].y);
				if (kz < 0) continue;
				const auto& SK = SG->staves[kz];
				const double ox = nodes[o].x, oy = nodes[o].y, jx = nodes[j].x, jy = nodes[j].y;
				const double du = (jx - ox) * d0[0] + (jy - oy) * d0[1], dv = (jx - ox) * n0[0] + (jy - oy) * n0[1];
				if (!(js::abs(dv) > js::abs(du)) || !(js::abs(staffPosProv(SK, ox * d0[0] + oy * d0[1], ox * n0[0] + oy * n0[1]) - staffPosProv(SK, jx * d0[0] + jy * d0[1], jx * n0[0] + jy * n0[1])) >= 0.5)) continue;
				for (int e : extraE) es.push_back(e);
				double pLo = 1e300, pHi = -1e300, uLo = 1e300, uHi = -1e300, vLo = 1e300, vHi = -1e300, iLo = 1e300, iHi = -1e300;
				for (int e : es) for (size_t qi = 0; qi < edges[e].points.size(); qi++) {
					const auto& q = edges[e].points[qi];
					const double U = q[0] * d0[0] + q[1] * d0[1], V = q[0] * n0[0] + q[1] * n0[1], pz = staffPosProv(SK, U, V);
					pLo = std::min(pLo, pz); pHi = std::max(pHi, pz); uLo = std::min(uLo, U); uHi = std::max(uHi, U); vLo = std::min(vLo, V); vHi = std::max(vHi, V);
					const double hw = (qi < edges[e].widths.size() ? edges[e].widths[qi] : 0) / 2;
					for (double dw : {-hw, hw}) { const double pi = staffPosProv(SK, U, V + dw); iLo = std::min(iLo, pi); iHi = std::max(iHi, pi); }
				}
				if (!(pHi - pLo < 1) || !(iHi - iLo >= 0.5) || !(std::hypot(uHi - uLo, vHi - vLo) < std::hypot(du, dv))) continue;
				bool merged = false;
				for (auto& c : cls) if (c.a == a && c.k == k && c.j == j) { for (int e : es) if (std::find(c.es.begin(), c.es.end(), e) == c.es.end()) c.es.push_back(e); c.fs.push_back(F.id); merged = true; }
				if (!merged) { cls.push_back(Cl{a, k, j, es, {F.id}}); for (int g : extraF) cls.back().fs.push_back(g); }
			}
			std::map<int, int> nOfA, claimE;
			for (const auto& c : cls) { nOfA[c.a]++; for (int e : c.es) if (strokeOf[e] != c.a) claimE[e]++; }
			for (const auto& c : cls) {
				if (nOfA[c.a] != 1 || stemOf.count(c.a)) continue;
				bool shared = false;
				for (int e : c.es) if (strokeOf[e] != c.a && claimE[e] != 1) shared = true;
				if (shared) continue;
				Region R;
				R.id = (int)regions.size(); R.ring = true; R.holes = 1; R.area = 0;
				double sx = 0, sy = 0; size_t np = 0;
				ISet ns;
				for (int e : c.es) { R.edges.add(e); for (const auto& q : edges[e].points) { R.points.push_back(Pair{{q[0], q[1]}}); sx += q[0]; sy += q[1]; np++; } ns.add(edges[e].a); ns.add(edges[e].b); if (strokeOf[e] != c.a) dashZ[strokeOf[e]] = 1; }
				if (!np) continue;
				R.x = sx / np; R.y = sy / np; R.nodes = ns.v;
				regions.push_back(std::move(R));
				cornerReg.push_back(0); cuspReg.push_back(0); symReg.push_back(0); directByCand.push_back(0);
				const int rid = regions.back().id;
				const Stroke& As = strokes[c.a];
				CoreStem st;
				st.id = (int)stems.size(); st.stroke = c.a; st.pos = posOf(As); st.free = 1 - c.k;
				st.iLo = st.iHi = c.k == 0 ? 0 : (int)st.pos.size() - 1;
				st.regions.push_back(rid);
				st.cut = true; st.cutX = nodes[c.j].x; st.cutY = nodes[c.j].y;
				signals.push_back(jobj({{"kind", jstr("cap-gol-prin-linie")}, {"stems", jints({st.id})}, {"regions", jints({rid})}, {"faces", jints(c.fs)}, {"note", jstr("candidat curat fără regiune; capul gol: fața de hârtie închisă de bucata terminală a tijei, de lanțul care pleacă din ea și de linia portativului pe care se termină — bucla contopită cu linia")}}));
				stemOf[c.a] = st.id;
				stems.push_back(std::move(st));
			}
		}
	}
	// (capul în cot · maratonul #2) Capul tras din ACEEAȘI trăsătură cu tija: un candidat curat, fără regiune, a cărui muchie
	//  de CAPĂT (după ultimul nod al trăsăturii, unde Stratul 1 schimbă primitiva) e capul-liniuță, iar restul trăsăturii e
	//  tija. La un singur capăt al candidatului:
	//   (i)   în nodul cotului și în vârful muchiei nu se întâlnește nimic în afară de trăsătură și de rânduri (vârful în hârtie
	//         ori pe o linie);
	//   (ii)  restul trăsăturii e încă tijă: coarda lui e transversală (T) și își schimbă treapta (P), iar punctele lui merg
	//         monoton pe normala portativului (o întoarcere mai mare decât lățimea peniței măsurată în acel punct nu e tijă —
	//         arcul cheii fa urcă și coboară);
	//   (iii) muchia de capăt e de-a lungul portativului (|Δ·d0| ≥ |Δ·n0|), marchează o singură poziție dar își acoperă
	//         treapta (linia de mijloc |Δpoz| < 1, cerneala — scheletul ± ½ lățimea peniței măsurată — |Δpoz| ≥ ½, ca la
	//         `cap-lipit`) și e mai mică decât restul trăsăturii (diagonala ei în cadrul θ < coarda tijei).
	// Capul: muchia de capăt ca regiune-liniuță; tija se termină în nodul cotului (ieșirea, build). Invariantul: ordinea pe
	// trăsătură, poziția discretă pe portativ și proiecțiile pe θ / θ + 90° (§7); Stratul 3; mărimi: S, lățimea peniței
	// (măsurată). Pen Test: capul grăbit e o liniuță trasă din vârful tijei fără ridicarea penei; nicio grosime ori lungime
	// absolută. Semnalul `cap-în-cot` {stems, regions, note}.
	if (haveFrame) {
		const auto d0 = SG->d0, n0 = SG->n0;
		struct Elbow { int a, k, e; };
		std::vector<Elbow> elbows;
		for (const auto& s : strokes) {
			if (!cand[s.id] || ladder[s.id] || cuspZ[s.id] || stemOf.count(s.id) || s.closed || s.ends.size() != 2 || !contactsOf(s).empty() || C.symStroke[s.id] >= 0) continue;
			if (s.edges.size() < 2 || s.nodes.size() != s.edges.size() + 1) continue;
			const int nN = (int)s.nodes.size();
			int got = -1, gotE = -1, nGot = 0;
			for (int k = 0; k < 2; k++) {
				const int h = k == 0 ? s.nodes[0] : s.nodes[nN - 1], el = k == 0 ? s.nodes[1] : s.nodes[nN - 2], o = k == 0 ? s.nodes[nN - 1] : s.nodes[0];
				const int e = k == 0 ? s.edges[0] : s.edges.back();
				const auto& E = edges[e];
				if (!((E.a == h && E.b == el) || (E.a == el && E.b == h))) continue;
				// (i) cotul și vârful: doar trăsătura și rândurile
				bool clean = true;
				for (int z : strokesAt[el]) if (z != s.id && !isStaff(z)) clean = false;
				for (int z : strokesAt[h]) if (z != s.id && !isStaff(z)) clean = false;
				if (!clean) continue;
				const int kz = provK(nodes[el].x, nodes[el].y);
				if (kz < 0) continue;
				const auto& St = SG->staves[kz];
				// (ii) restul trăsăturii: (T), (P) pe coarda o → cot, monoton pe normală
				const double dx = nodes[el].x - nodes[o].x, dy = nodes[el].y - nodes[o].y;
				const double dU = dx * d0[0] + dy * d0[1], dV = dx * n0[0] + dy * n0[1];
				if (!(std::fabs(dV) > std::fabs(dU))) continue;
				const double po = staffPosProv(St, nodes[o].x * d0[0] + nodes[o].y * d0[1], nodes[o].x * n0[0] + nodes[o].y * n0[1]);
				const double pe = staffPosProv(St, nodes[el].x * d0[0] + nodes[el].y * d0[1], nodes[el].x * n0[0] + nodes[el].y * n0[1]);
				if (!(std::fabs(pe - po) >= 0.5)) continue;
				bool inc = true, dec = true;
				double mx = -1e300, mn = 1e300;
				for (int e2 : s.edges) {
					if (e2 == e) continue;
					const auto& P = edges[e2].points;
					for (size_t q = 0; q < P.size(); q++) {
						const double V = P[q][0] * n0[0] + P[q][1] * n0[1], w = q < edges[e2].widths.size() ? edges[e2].widths[q] : 1;
						if (V < mx - w) inc = false;
						if (V > mn + w) dec = false;
						mx = std::max(mx, V); mn = std::min(mn, V);
					}
				}
				if (!inc && !dec) continue;
				// (iii) muchia de capăt: de-a lungul portativului, o singură poziție care își acoperă treapta, mai mică decât tija
				const double tx = nodes[h].x - nodes[el].x, ty = nodes[h].y - nodes[el].y;
				if (!(std::fabs(tx * d0[0] + ty * d0[1]) >= std::fabs(tx * n0[0] + ty * n0[1]))) continue;
				double pLo = 1e300, pHi = -1e300, iLo = 1e300, iHi = -1e300, uLo = 1e300, uHi = -1e300, vLo = 1e300, vHi = -1e300;
				for (size_t qi = 0; qi < E.points.size(); qi++) {
					const auto& q = E.points[qi];
					const double U = q[0] * d0[0] + q[1] * d0[1], V = q[0] * n0[0] + q[1] * n0[1], pp = staffPosProv(St, U, V);
					pLo = std::min(pLo, pp); pHi = std::max(pHi, pp); uLo = std::min(uLo, U); uHi = std::max(uHi, U); vLo = std::min(vLo, V); vHi = std::max(vHi, V);
					const double hw = (qi < E.widths.size() ? E.widths[qi] : 0) / 2;
					for (double dv : {-hw, hw}) { const double pi = staffPosProv(St, U, V + dv); iLo = std::min(iLo, pi); iHi = std::max(iHi, pi); }
				}
				if (!(pHi - pLo < 1 && iHi - iLo >= 0.5)) continue;
				if (!(std::hypot(uHi - uLo, vHi - vLo) < std::hypot(dx, dy))) continue;
				got = k; gotE = e; nGot++;
			}
			if (nGot == 1) elbows.push_back(Elbow{s.id, got, gotE});
		}
		for (const auto& b : elbows) {
			const Stroke& As = strokes[b.a];
			const int nN = (int)As.nodes.size();
			Region R;
			R.id = (int)regions.size(); R.ring = true; R.dash = true; R.holes = 0; R.area = 0;
			double sx = 0, sy = 0; size_t np = 0;
			R.edges.add(b.e);
			for (const auto& q : edges[b.e].points) { R.points.push_back(Pair{{q[0], q[1]}}); sx += q[0]; sy += q[1]; np++; }
			ISet ns;
			ns.add(edges[b.e].a); ns.add(edges[b.e].b);
			R.x = sx / np; R.y = sy / np; R.nodes = ns.v;
			regions.push_back(std::move(R));
			cornerReg.push_back(0); cuspReg.push_back(0); symReg.push_back(0); directByCand.push_back(0);
			const int rid = regions.back().id;
			CoreStem st;
			st.id = (int)stems.size(); st.stroke = b.a; st.pos = posOf(As); st.free = 1 - b.k;
			st.iLo = st.iHi = b.k == 0 ? 1 : nN - 2;
			st.regions.push_back(rid);
			signals.push_back(jobj({{"kind", jstr("cap-în-cot")}, {"stems", jints({st.id})}, {"regions", jints({rid})}, {"note", jstr("candidat curat fără regiune; capul: muchia lui de capăt — de-a lungul portativului, pe o singură poziție care își acoperă treapta, mai mică decât tija —, trasă din aceeași trăsătură cu tija (cotul); restul trăsăturii e tijă (T, P, monotonă pe normală)")}}));
			stemOf[b.a] = st.id;
			stems.push_back(std::move(st));
		}
	}

	// (tija din punte · Blocul A, profilul de atașamente pe cerneală — attach.hpp; mandatul §7) Grinda e definită de
	// legătura ei între capetele tijelor (CLAUDE.md §3); aici legătura se citește pe CERNEALĂ, nu pe scheletul de 1 px.
	// Un candidat (T, P) care nu e încă tijă — ori o trăsătură (T, P) în formă de bară — e tijă dacă:
	//   (G)  un capăt al lui e prins (lipit în zona capătului, ori prin gol de ≤ ½ S în fața lui) de o componentă de
	//        cerneală liberă care e prinsă și de capătul LIBER al unei tije — fără ca panglicile celor două să se
	//        suprapună și fără nod comun între trăsăturile lor (steagul și prelungirea tijei ies din tija însăși; tija
	//        vecină e despărțită de ea prin grindă); candidatul legat direct de ORICARE tijă prinsă de acea cerneală e
	//        ramura ei și nu se deduce nimic din ea;
	//   (H)  celălalt capăt arată un cap: (lob) cerneală liberă care atinge doar candidatul și iese lateral din coarda
	//        lui cu mai mult de o lățime a lui; (pată) prima cerneală întâlnită pe prelungirea axei, prin hârtie, la cel
	//        mult lungimea candidatului, care nu atinge nicio altă trăsătură transversală; (liniuță) prima întâlnire pe
	//        axă, la ≤ ½ S, e un candidat mai scurt decât el;
	//   (G2) fără (H): componenta de la (G) e prinsă de capetele libere a cel puțin DOUĂ tije — e grindă prin structură
	//        (un steag nu leagă două tije), deci candidatul atârnat de ea e tijă chiar fără cap văzut; tija rămâne fără
	//        regiune (Stratul 4 vede o tijă fără cap: nicio afirmație).
	// Iterativ: tijele deduse devin ancore. Capul: masa din componentă (nefolosită, nu colț / vârf comun / simbol), ori
	// trăsăturile din componentă ca regiune-liniuță (Region.dash); fără niciuna, tija rămâne fără regiune.
	// Invariantul: incidența cernelii de-a lungul trăsăturii și ordinea pe axa ei (un capăt la grindă, celălalt la cap).
	// Pen Test: nota scrisă în grabă își păstrează tija prinsă de grindă și capul la celălalt capăt, oricât de mic, subțire
	// ori desprins; nicio grosime de cap, lungime de tijă, parte a capului, unghi sau pixel. Mărimi auto-calibrate: lățimea
	// trăsăturii înseși (mediana rulărilor ei), grosimea liniei rândului, S al portativului. Semnalul `tijă-din-punte`
	// {stems, regions, head, note}.
	AttMap AM;
	if (haveFrame && M) {
		std::vector<int> order, rest;
		auto zLen = [&](int z) { double l = 0; for (int e : strokes[z].edges) l += edges[e].length; return l; };
		for (const auto& st : stems) order.push_back(st.stroke);
		for (const auto& s : strokes) if (!isStaff(s.id) && !s.closed && s.ends.size() == 2 && !stemOf.count(s.id) && isTr[s.id] && isStep[s.id]) rest.push_back(s.id);
		std::stable_sort(order.begin(), order.end(), [&](int a, int b) { return zLen(a) > zLen(b); });
		std::stable_sort(rest.begin(), rest.end(), [&](int a, int b) { return zLen(a) > zLen(b); });
		order.insert(order.end(), rest.begin(), rest.end());
		AM = inkAttachments(*M, fx, fy, *SG, T, order);
		if (AM.ok) {
			const auto& RB = AM.ribs;
			std::vector<char> barLike(strokes.size(), 0); // (T, P) în formă de bară: nu e candidat, dar poate atârna de o grindă
			for (int z : rest) if (!cand[z]) barLike[z] = 1;
			std::vector<char> usedReg(regions.size(), 0);
			for (const auto& st : stems) for (int r : st.regions) usedReg[r] = 1;
			// (fără legătură directă) panglicile nu se suprapun și trăsăturile nu au niciun nod comun, nici noduri în aceeași masă
			// (pata joncțiunii): ce pleacă din nodul tijei e ramura ei (steagul, prelungirea ei dincolo de steag), nu tija
			// vecină de pe aceeași grindă
			auto noDirect = [&](int a, int b) {
				if (contains(RB[a].direct, b) || contains(RB[b].direct, a)) return false;
				for (int n : strokes[RB[a].stroke].nodes) if (contains(strokes[RB[b].stroke].nodes, n)) return false;
				for (int n : strokes[RB[a].stroke].nodes) for (int m : nodes[n].masses) for (int n2 : strokes[RB[b].stroke].nodes) if (contains(nodes[n2].masses, m)) return false;
				return true;
			};
			auto dashRegion = [&](const std::vector<int>& zs) {
				Region R;
				R.id = (int)regions.size(); R.ring = true; R.dash = true; R.holes = 0; R.area = 0;
				double sx = 0, sy = 0; int np = 0;
				ISet ns;
				for (int z : zs) { for (int e : strokes[z].edges) { R.edges.add(e); for (const auto& q : edges[e].points) { R.points.push_back(Pair{{q[0], q[1]}}); sx += q[0]; sy += q[1]; np++; } } for (int n : strokes[z].nodes) ns.add(n); }
				if (!np) return -1;
				for (int z : zs) dashZ[z] = 1;
				R.x = sx / np; R.y = sy / np; R.nodes = ns.v;
				regions.push_back(std::move(R));
				cornerReg.push_back(0); cuspReg.push_back(0); symReg.push_back(0); directByCand.push_back(0); usedReg.push_back(1);
				return regions.back().id;
			};
			// (COTUL) capul-cârlig: muchiile trăsăturii z care stau, în majoritatea punctelor lor, dincolo de cot (față de capătul
			// prins de grindă, e) — aceeași formă de regiune ca liniuța, dar fără să scoată trăsătura dintre tije
			auto hookRegion = [&](int z, const AttRibbon& r, int elbow, int e) {
				Region R;
				R.id = (int)regions.size(); R.ring = true; R.dash = true; R.hook = true; R.holes = 0; R.area = 0;
				double sx = 0, sy = 0; int np = 0;
				ISet ns;
				for (int ed : strokes[z].edges) {
					int beyond = 0, all = 0;
					for (const auto& q : edges[ed].points) {
						const double mx = (q[0] + 0.5) / fx - 0.5, my = (q[1] + 0.5) / fy - 0.5; size_t bi = 0; double bd = 1e300;
						for (size_t k = 0; k < r.pts.size(); k++) { const double d = (r.pts[k][0] - mx) * (r.pts[k][0] - mx) + (r.pts[k][1] - my) * (r.pts[k][1] - my); if (d < bd) { bd = d; bi = k; } }
						all++; if (e == 0 ? (int)bi > elbow : (int)bi < elbow) beyond++;
					}
					if (!all || 2 * beyond <= all) continue;
					R.edges.add(ed);
					for (const auto& q : edges[ed].points) { R.points.push_back(Pair{{q[0], q[1]}}); sx += q[0]; sy += q[1]; np++; }
				}
				if (!np) return -1;
				for (int n : strokes[z].nodes) ns.add(n);
				R.x = sx / np; R.y = sy / np; R.nodes = ns.v;
				regions.push_back(std::move(R));
				cornerReg.push_back(0); cuspReg.push_back(0); symReg.push_back(0); directByCand.push_back(0); usedReg.push_back(1);
				return regions.back().id;
			};
			auto regionOfComp = [&](int comp, int self) {
				int best = -1;
				for (const auto& R : regions) {
					if (R.ring || R.frame || R.mass < 0 || usedReg[R.id] || cornerReg[R.id] || cuspReg[R.id] || symReg[R.id]) continue;
					long in = 0, all = 0;
					for (const auto& q : R.runs) for (int x = q[1]; x <= q[2]; x++) { all++; if (AM.compAt(x, q[0]) == comp) in++; }
					if (!all || 2 * in < all) continue;
					if (best < 0 || R.area > regions[best].area) best = R.id;
				}
				if (best >= 0) { usedReg[best] = 1; return best; }
				std::vector<int> zs;
				for (const auto& b : strokes) {
					if (b.id == self || isStaff(b.id) || stemOf.count(b.id) || dashZ[b.id] || C.symStroke[b.id] >= 0 || touchesRegion(b.id)) continue;
					long in = 0, all = 0;
					for (int e : b.edges) for (const auto& q : edges[e].points) { all++; if (AM.compAt(q[0], q[1]) == comp) in++; }
					if (all && 2 * in >= all) zs.push_back(b.id);
				}
				return zs.empty() ? -1 : dashRegion(zs);
			};
			struct HeadEv { int kind = 0, comp = -1, rib = -1, cut = -1; }; // 1 lob · 2 pată · 3 liniuță; cut: pasul de pe panglică unde începe lobul
			auto headOf = [&](int ri, int oe) {
				HeadEv hv;
				const AttRibbon& r = RB[ri];
				double best = 0;
				for (const auto& a : r.atts) {
					if (!r.at(a, oe) || AM.comps[a.comp].inBand) continue;
					bool other = false;
					for (int o : AM.comps[a.comp].ribs) if (o != ri && !barLike[RB[o].stroke]) other = true;
					if (other || !(a.lat > r.w / 2 + 1 + r.w)) continue;
					if (!hv.kind || a.lat > best) { hv.kind = 1; hv.comp = a.comp; best = a.lat; hv.cut = a.s0 < 0 ? -1 : oe == 0 ? a.s1 : a.s0; }
				}
				if (hv.kind) return hv;
				for (const auto& p : r.probe[oe]) {
					if (p.rib >= 0) {
						const int z = RB[p.rib].stroke;
						if (!stemOf.count(z) && !barLike[z] && !dashZ[z] && RB[p.rib].len < r.len && p.g <= r.S / 2) { hv.kind = 3; hv.rib = p.rib; }
						return hv;
					}
					const AttComp& c = AM.comps[p.comp];
					if (c.inBand) continue;
					bool other = false;
					for (int o : c.ribs) if (o != ri) other = true;
					const AttContact* mine = r.with(p.comp);
					if (mine && mine->s0 >= 0 && !other) continue; // capacul propriu al trăsăturii (fără ieșire laterală)
					if (!other) { hv.kind = 2; hv.comp = p.comp; }
					return hv;
				}
				return hv;
			};
			std::vector<int> pool;
			for (const auto& s : strokes) if (AM.ribOf[s.id] >= 0 && !stemOf.count(s.id) && (cand[s.id] || barLike[s.id]) && !ladder[s.id] && !cuspZ[s.id] && !dashZ[s.id] && C.symStroke[s.id] < 0) pool.push_back(s.id);
			bool changed = true;
			for (int pass = 0; changed && pass < 8; pass++) {
				changed = false;
				for (int z : pool) {
					if (stemOf.count(z) || dashZ[z]) continue;
					// (ramura unei tije) candidatul care are un nod comun cu o tijă e continuarea ori ramura ei (regula lanțului de la
					// grinzi îl ține pe partea ei liberă), nu o tijă nouă
					bool ofStem = false;
					for (int n : strokes[z].nodes) for (int z2 : strokesAt[n]) if (z2 != z && stemOf.count(z2)) ofStem = true;
					if (ofStem) continue;
					const int ri = AM.ribOf[z];
					const AttRibbon& r = RB[ri];
					for (int e = 0; e < 2; e++) {
						int nAnch = 0;
						for (const auto& a : r.atts) {
							if (!r.at(a, e) || AM.comps[a.comp].inBand) continue;
							int k = 0; bool branch = false; // branch: candidatul e ramura uneia dintre tijele prinse de această cerneală
							for (int o : AM.comps[a.comp].ribs) {
								if (o == ri) continue;
								auto it = stemOf.find(RB[o].stroke);
								if (it == stemOf.end()) continue;
								const int f = stems[it->second].free;
								if (f < 0) continue;
								const AttContact* b = RB[o].with(a.comp);
								if (!b || !RB[o].at(*b, f)) continue;
								// (alături pe portativ) capătul prins al candidatului și capătul liber al tijei stau în locuri diferite ale
								// grinzii: pe direcția portativului îi desparte mai mult decât lățimile lor; altfel candidatul pleacă din
								// vârful tijei (steagul, prelungirea ei printr-o bucată de joncțiune) — e ramura ei
								const auto &pe = e ? r.pts.back() : r.pts.front(), &pf = f ? RB[o].pts.back() : RB[o].pts.front();
								const bool apart = js::abs((pe[0] - pf[0]) * AM.ux + (pe[1] - pf[1]) * AM.uy) > r.hw + RB[o].hw;
								if (apart && noDirect(ri, o)) k++; else branch = true;
							}
							if (!branch) nAnch = std::max(nAnch, k);
						}
						if (!nAnch) continue;
						const HeadEv hv = headOf(ri, 1 - e);
						if (!hv.kind && nAnch < 2) continue;
						// (COTUL · „trăsătura care cotește se taie la cot”) §5 · invariantul: CONȚINEREA — tija e o linie dreaptă DE
						//  CERNEALĂ: coarda dintre capetele ei trebuie să stea în cerneala ei. Dacă axa trăsăturii se depărtează de
						//  coardă cu mai mult decât lățimea PROPRIE a trăsăturii (mediana rulărilor ei, r.w — nicio constantă), coarda
						//  iese din cerneală: trăsătura cotește. Cotul = punctul axei cel mai depărtat de coardă. Tija = bucata de la
						//  capătul prins de grindă până la cot, dacă ea însăși e dreaptă (aceeași măsură pe coarda ei); bucata de după
						//  cot e la capătul capului: capul-cârlig (scris subțire, fără nicio îngroșare). Pen Test: o tijă trasă în
						//  grabă se poate înclina ori curba ușor, dar nu iese din propria ei lățime; un cârlig la capătul ei e capul,
						//  oricât de subțire. Colțul tijei cu grinda nu e cot: cât ține lipirea de cerneala prinsă la capătul liber nu se
						//  caută nimic, iar bucata rămasă trebuie să fie ea însăși candidat de tijă ((T) și (P), excepția §3). Nicio
						//  lungime, niciun unghi fix, niciun pixel. Mărime auto-calibrată: lățimea trăsăturii. Strat 3: nicio durată.
						int elbow = -1;
						if (hv.cut <= 0 && r.pts.size() >= 3) {
							const int n = (int)r.pts.size();
							// (colțul cu grinda nu e cot) căutarea începe unde se termină lipirea de cerneala prinsă la capătul e
							int i0 = e == 0 ? 0 : n - 1;
							for (const auto& a : r.atts) if (a.s0 >= 0 && r.at(a, e) && !AM.comps[a.comp].inBand) i0 = e == 0 ? std::max(i0, a.s1) : std::min(i0, a.s0);
							const int i1 = e == 0 ? n - 1 : 0, lo = std::min(i0, i1), hi = std::max(i0, i1);
							const auto dev = [&](int j0, int j1, int& at) { const double cx = r.pts[j1][0] - r.pts[j0][0], cy = r.pts[j1][1] - r.pts[j0][1], cl = js::sqrt(cx * cx + cy * cy); double best = 0; at = j0; if (!(cl > 0)) return 0.0; for (int k = j0 + 1; k < j1; k++) { const double d = js::abs((r.pts[k][0] - r.pts[j0][0]) * cy - (r.pts[k][1] - r.pts[j0][1]) * cx) / cl; if (d > best) { best = d; at = k; } } return best; };
							int bk = lo, tmp = 0;
							if (hi - lo >= 2 && dev(lo, hi, bk) > r.w && bk > lo && bk < hi && !(dev(std::min(i0, bk), std::max(i0, bk), tmp) > r.w)) {
								// bucata rămasă e ea însăși candidat de tijă: (T) și (P) pe coarda ei, în cadrul θ al portativului
								const auto d0 = SG->d0, n0 = SG->n0;
								const double ax = (r.pts[i0][0] + 0.5) * fx - 0.5, ay = (r.pts[i0][1] + 0.5) * fy - 0.5, bx = (r.pts[bk][0] + 0.5) * fx - 0.5, by = (r.pts[bk][1] + 0.5) * fy - 0.5;
								const double du = (bx - ax) * d0[0] + (by - ay) * d0[1], dv = (bx - ax) * n0[0] + (by - ay) * n0[1];
								const int ks = provK((ax + bx) / 2, (ay + by) / 2);
								if (ks >= 0 && js::abs(dv) > js::abs(du)) {
									const GStaff& St = SG->staves[ks];
									if (js::abs(staffPosProv(St, ax * d0[0] + ay * d0[1], ax * n0[0] + ay * n0[1]) - staffPosProv(St, bx * d0[0] + by * d0[1], bx * n0[0] + by * n0[1])) >= 0.5) elbow = bk;
								}
							}
						}
						int rid = -1;
						if (hv.kind == 1 || hv.kind == 2) rid = regionOfComp(hv.comp, z);
						else if (hv.kind == 3) rid = dashRegion({RB[hv.rib].stroke});
						CoreStem st;
						st.id = (int)stems.size(); st.stroke = z; st.pos = posOf(strokes[z]); st.free = e;
						st.iLo = st.iHi = st.free == 1 ? 0 : (int)st.pos.size() - 1;
						if (rid >= 0) st.regions.push_back(rid);
						if (hv.cut > 0 && hv.cut < r.len) { st.cut = true; st.cutX = (r.pts[hv.cut][0] + 0.5) * fx - 0.5; st.cutY = (r.pts[hv.cut][1] + 0.5) * fy - 0.5; }
						else if (elbow >= 0) {
							st.cut = true; st.cutX = (r.pts[elbow][0] + 0.5) * fx - 0.5; st.cutY = (r.pts[elbow][1] + 0.5) * fy - 0.5;
							if (rid < 0) { rid = hookRegion(z, r, elbow, e); if (rid >= 0) st.regions.push_back(rid); }
						}
						signals.push_back(jobj({{"kind", jstr("tijă-din-punte")}, {"stems", jints({st.id})}, {"regions", jints(st.regions)}, {"head", jstr(hv.kind == 1 ? "lob" : hv.kind == 2 ? "pată" : hv.kind == 3 ? "liniuță" : elbow >= 0 && rid >= 0 ? "cârlig" : "fără")}, {"elbow", jnum(elbow >= 0 ? 1 : 0)}, {"note", jstr("candidat prins prin cerneală de capătul liber al unei tije (grinda), fără suprapunere cu ea; celălalt capăt: capul (lob lateral, pată izolată pe axă ori liniuță) — sau, fără cap văzut, grinda leagă cel puțin două tije")}}));
						stemOf[z] = st.id;
						stems.push_back(std::move(st));
						changed = true;
						break;
					}
				}
			}
			// (capul-lob pe cerneală · sprint MUSCIMA) Capul plin înghițit de o linie de portativ: Stratul 1 nu mai vede nicio
			//  masă (linia taie pata), dar harta de atașamente pe cerneală vede lobul de la capătul trăsăturii. Un candidat
			//  (T, P) curat, fără regiune și care nu e ramura unei tije, e tijă cu capul în lob dacă:
			//   (i)   la EXACT un capăt al lui harta dă un lob (aceeași dovadă de cap ca la tija din punte: componentă liberă în
			//         zona capătului — lipită ori prin gol —, ieșită lateral din coarda lui), iar la celălalt capăt nimic;
			//   (ii)  componenta e doar a lui (nicio altă panglică n-o atinge) și niciun alt candidat n-o cere;
			//   (iii) capătul cu lobul n-are schelet propriu în afara rândurilor (capul cu schelet e al regulilor pe schelet:
			//         liniuța, cotul, capul lipit), celălalt capăt e vârf gol, iar nodurile dintre ele ating doar rânduri;
			//   (iv)  lobul își acoperă treapta și marchează o singură poziție (întinderea lui pe normală: ≥ ½ și < 1, în S al
			//         portativului panglicii) și e mai mic decât tija (diagonala cutiei lui în cadrul θ < coarda trăsăturii);
			//   (v)   lobul stă LATERAL: centrul cutiei lui cade în afara benzii de cerneală a tijei (jumătate din lățimea ei
			//         proprie, mediana rulărilor), de oricare parte.
			//  §5 · invariantul: INCIDENȚA pe cerneală (lob exclusiv, la un singur capăt), ordinea pe axa tijei (celălalt capăt
			//  gol) și poziția discretă pe portativ. Mărimi auto-calibrate: lățimea proprie a trăsăturii și S al portativului
			//  ei; niciun pixel, nicio fereastră de lungime, nicio parte preferată (stânga / dreapta). Pen Test: nota cu capul
			//  scris peste linie e aceeași notă oricât de groasă ar fi linia care îl taie. Stratul 3.
			//  UMPLEREA nu se presupune: lobul care e un inel al Stratului 1 e cap GOL (regiunea e inelul); altfel masa
			//  Stratului 1 din componentă; altfel cerneala componentei, cu hârtia închisă din cutia ei citită pe mască —
			//  închisă de cerneala componentei singure → gol; închisă doar cu ajutorul altei cerneli (linia, tija) → plin cu
			//  citirea „gol” expusă (D5, `umplere-ambiguă`) pe fețele Stratului 1 din acea hârtie, iar dacă fețele n-o acoperă
			//  toată nu se afirmă nimic; fără hârtie închisă → plin.
			{
				struct Lobe { int z, e, comp, cut; };
				std::vector<Lobe> lobes;
				std::map<int, int> nComp;
				for (const auto& s : strokes) {
					const int z = s.id;
					if (AM.ribOf[z] < 0 || !cand[z] || stemOf.count(z) || ladder[z] || cuspZ[z] || dashZ[z] || C.symStroke[z] >= 0 || s.closed || s.ends.size() != 2 || !contactsOf(s).empty()) continue;
					bool ofStem = false;
					for (int n : s.nodes) for (int z2 : strokesAt[n]) if (z2 != z && stemOf.count(z2)) ofStem = true;
					if (ofStem) continue;
					const int ri = AM.ribOf[z];
					const AttRibbon& r = RB[ri];
					if (r.pts.size() < 2) continue;
					const HeadEv h0 = headOf(ri, 0), h1 = headOf(ri, 1);
					if ((h0.kind == 1) == (h1.kind == 1) || (h0.kind && h1.kind)) continue;
					const int e = h0.kind == 1 ? 0 : 1;
					const HeadEv& hv = e == 0 ? h0 : h1;
					const AttComp& c = AM.comps[hv.comp];
					if (c.ribs.size() != 1) continue;
					const auto &pe = e == 0 ? r.pts.front() : r.pts.back(), &po = e == 0 ? r.pts.back() : r.pts.front();
					bool bare = true;
					for (int w : strokesAt[s.ends[0]]) if (w != z && !isStaff(w)) bare = false;
					for (int w : strokesAt[s.ends[1]]) if (w != z && !isStaff(w)) bare = false;
					for (size_t i = 1; i + 1 < s.nodes.size(); i++) for (int w : strokesAt[s.nodes[i]]) if (w != z && !isStaff(w)) bare = false;
					if (!bare) continue;
					const double dp = (c.v1 - c.v0) / r.S, diag = std::hypot(c.u1 - c.u0, c.v1 - c.v0);
					const double chordM = std::hypot((nodes[s.ends[0]].x - nodes[s.ends[1]].x) / fx, (nodes[s.ends[0]].y - nodes[s.ends[1]].y) / fy);
					if (!(dp >= 0.5) || !(dp < 1) || !(diag < chordM)) continue;
					const double eu = pe[0] * AM.ux + pe[1] * AM.uy, ev = -pe[0] * AM.uy + pe[1] * AM.ux, ou = po[0] * AM.ux + po[1] * AM.uy, ov = -po[0] * AM.uy + po[1] * AM.ux;
					const double al = std::hypot(eu - ou, ev - ov);
					if (!(al > 0)) continue;
					const double side = (((c.u0 + c.u1) / 2 - eu) * (ev - ov) - ((c.v0 + c.v1) / 2 - ev) * (eu - ou)) / al;
					if (!(js::abs(side) > r.w / 2)) continue;
					lobes.push_back(Lobe{z, e, hv.comp, hv.cut});
					nComp[hv.comp]++;
				}
				for (const auto& L : lobes) {
					if (nComp[L.comp] != 1 || stemOf.count(L.z)) continue;
					const AttRibbon& r = RB[AM.ribOf[L.z]];
					// (umplerea) lobul care e un INEL al Stratului 1 (ciclu de trăsături, nefolosit de altă tijă) e cap GOL: regiunea
					// lui e inelul însuși, iar umplerea o hotărăște Pasul 4b, ca la orice inel. Altfel masa; altfel cerneala
					// componentei — doar dacă nu închide hârtie (o pată cu hârtie închisă și fără inel în graf nu se afirmă plină).
					int rid = -1;
					{
						std::unordered_set<int> taken;
						for (const auto& q : stems) for (int r0 : q.regions) taken.insert(r0);
						size_t bestN = 0;
						for (const auto& R : regions) {
							if (!R.ring || R.dash || R.frame || R.mass >= 0 || taken.count(R.id) || usedReg[R.id] || cornerReg[R.id] || cuspReg[R.id] || symReg[R.id] || R.points.empty()) continue;
							size_t in = 0;
							for (const auto& q : R.points) if (AM.compAt(q[0], q[1]) == L.comp) in++;
							if (2 * in < R.points.size()) continue;
							if (rid < 0 || R.points.size() > bestN) { rid = R.id; bestN = R.points.size(); }
						}
					}
					if (rid < 0) for (const auto& R : regions) {
						if (R.ring || R.frame || R.mass < 0 || usedReg[R.id] || cornerReg[R.id] || cuspReg[R.id] || symReg[R.id]) continue;
						long in = 0, all = 0;
						for (const auto& q : R.runs) for (int x = q[1]; x <= q[2]; x++) { all++; if (AM.compAt(x, q[0]) == L.comp) in++; }
						if (!all || 2 * in < all) continue;
						if (rid < 0 || R.area > regions[rid].area) rid = R.id;
					}
					if (rid >= 0) usedReg[rid] = 1;
					if (rid < 0) {
						// Hârtia închisă din cutia componentei (hârtie la care nu se ajunge din afara cutiei): (a) închisă de cerneala
						// componentei SINGURE → capul e gol; (b) închisă doar cu ajutorul altei cerneli (linia portativului, tija) →
						// D5: plin, cu citirea „gol” expusă pe fețele Stratului 1 din acea hârtie; dacă hârtia închisă nu e toată
						// acoperită de fețe, nu se afirmă nimic; (c) nicio hârtie închisă → plin.
						int x0 = AM.w, y0 = AM.h, x1 = -1, y1 = -1;
						std::vector<Pair> pts;
						double sx = 0, sy = 0;
						for (int y = 0; y < AM.h; y++) for (int x = 0; x < AM.w; x++) if (AM.lab[(size_t)y * AM.w + x] == L.comp) { x0 = std::min(x0, x); x1 = std::max(x1, x); y0 = std::min(y0, y); y1 = std::max(y1, y); const double gx = (x + 0.5) * fx - 0.5, gy = (y + 0.5) * fy - 0.5; pts.push_back(Pair{{gx, gy}}); sx += gx; sy += gy; }
						if (pts.empty()) continue;
						x0 = std::max(0, x0 - 1); y0 = std::max(0, y0 - 1); x1 = std::min(AM.w - 1, x1 + 1); y1 = std::min(AM.h - 1, y1 + 1);
						const int bw = x1 - x0 + 1, bh = y1 - y0 + 1;
						auto at = [&](int x, int y) { return (size_t)(y - y0) * bw + (x - x0); };
						auto flood = [&](bool ownOnly) {
							std::vector<char> seen((size_t)bw * bh, 0);
							std::vector<std::array<int, 2>> st2;
							auto open = [&](int x, int y) { return ownOnly ? AM.lab[(size_t)y * AM.w + x] != L.comp : AM.ink[(size_t)y * AM.w + x] == 0; };
							for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) if ((x == x0 || x == x1 || y == y0 || y == y1) && open(x, y) && !seen[at(x, y)]) { seen[at(x, y)] = 1; st2.push_back({{x, y}}); }
							while (!st2.empty()) {
								const auto q = st2.back(); st2.pop_back();
								for (int d = 0; d < 4; d++) { const int x = q[0] + (d == 0) - (d == 1), y = q[1] + (d == 2) - (d == 3); if (x < x0 || x > x1 || y < y0 || y > y1 || !open(x, y) || seen[at(x, y)]) continue; seen[at(x, y)] = 1; st2.push_back({{x, y}}); }
							}
							return seen;
						};
						const std::vector<char> seenAll = flood(false), seenOwn = flood(true);
						bool own = false; long nEnc = 0;
						std::vector<char> enc((size_t)bw * bh, 0);
						for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) if (AM.ink[(size_t)y * AM.w + x] == 0) { if (!seenOwn[at(x, y)]) own = true; if (!seenAll[at(x, y)]) { enc[at(x, y)] = 1; nEnc++; } }
						std::vector<int> pockets;
						if (!own && nEnc) {
							for (const auto& F : faces) {
								if (!F.masses.empty() || F.runs.empty()) continue;
								bool inside = true; long n = 0;
								for (const auto& q : F.runs) for (int gx = q[1]; gx <= q[2] && inside; gx++) { const int x = (int)std::lround((gx + 0.5) / fx - 0.5), y = (int)std::lround((q[0] + 0.5) / fy - 0.5); if (x < x0 || x > x1 || y < y0 || y > y1 || !enc[at(x, y)]) inside = false; else n++; }
								if (!inside || !n) continue;
								for (const auto& q : F.runs) for (int gx = q[1]; gx <= q[2]; gx++) { const int x = (int)std::lround((gx + 0.5) / fx - 0.5), y = (int)std::lround((q[0] + 0.5) / fy - 0.5); if (enc[at(x, y)] == 1) { enc[at(x, y)] = 2; nEnc--; } }
								pockets.push_back(F.id);
							}
							if (nEnc) continue;
						}
						Region R;
						R.id = (int)regions.size(); R.ring = true; R.dash = !own; R.holes = own ? 1 : 0; R.area = 0;
						R.pockets = pockets;
						R.points = std::move(pts);
						R.x = sx / R.points.size(); R.y = sy / R.points.size();
						regions.push_back(std::move(R));
						cornerReg.push_back(0); cuspReg.push_back(0); symReg.push_back(0); directByCand.push_back(0); usedReg.push_back(1);
						rid = regions.back().id;
					}
					// firele de schelet din componentă sunt ale capului (nu mai pot fi altceva)
					for (const auto& b : strokes) {
						if (b.id == L.z || isStaff(b.id) || stemOf.count(b.id) || dashZ[b.id] || C.symStroke[b.id] >= 0 || touchesRegion(b.id)) continue;
						long in = 0, all = 0;
						for (int e : b.edges) for (const auto& q : edges[e].points) { all++; if (AM.compAt(q[0], q[1]) == L.comp) in++; }
						if (all && 2 * in >= all) dashZ[b.id] = 1;
					}
					CoreStem st;
					st.id = (int)stems.size(); st.stroke = L.z; st.pos = posOf(strokes[L.z]); st.free = 1 - L.e;
					st.iLo = st.iHi = st.free == 1 ? 0 : (int)st.pos.size() - 1;
					st.regions.push_back(rid);
					if (L.cut > 0 && L.cut < r.len) { st.cut = true; st.cutX = (r.pts[L.cut][0] + 0.5) * fx - 0.5; st.cutY = (r.pts[L.cut][1] + 0.5) * fy - 0.5; }
					signals.push_back(jobj({{"kind", jstr("cap-lob-pe-cerneală")}, {"stems", jints({st.id})}, {"regions", jints({rid})}, {"note", jstr("candidat curat fără regiune; capul: componenta de cerneală de la un singur capăt al lui, doar a lui, ieșită lateral din coarda lui, pe o singură poziție care își acoperă treapta, mai mică decât tija; capătul n-are schelet propriu, celălalt capăt e vârf gol")}}));
					stemOf[L.z] = st.id;
					stems.push_back(std::move(st));
				}
			}
			resetContacts();
		}
	}

	// 4b. umplerea capetelor — doar din ce MĂRGINEȘTE hârtia închisă (Pasul 2.3), fără mărimi; D5 → ambele citiri expuse
	// (fața închisă de cap · sprint MUSCIMA) O față de hârtie mărginită de O SINGURĂ masă și, în rest, doar de rânduri și de
	//  cerneala legată de masă (muchiile ne-rând ale feței, cu nodurile masei contopite, formează o singură bucată), pe care
	//  cerneala o atinge în cel puțin DOUĂ noduri ale masei aflate în afara benzii oricărui rând, e interiorul unui cap gol
	//  al cărui inel trece prin masă: cerneala pleacă din masă și se întoarce în ea, iar linia portativului care taie capul
	//  nu închide nimic singură (doimea pe linie cu joncțiunea tijă–inel îngroșată: W-07 p1). Masa primește fața ca buzunar
	//  → umplere-ambiguă (ambele citiri, Stratul 4 decide); nu se hotărăște nimic. Felia de lângă linie (capătul liniei intră
	//  în masă) și celula unui spațiu închisă de linii cotite spre verticale nu contează: nodurile lor de pe masă stau în
	//  banda rândului. Invariantul: incidența (masă–față–muchii) + ordinea față de rânduri; nicio mărime.
	std::unordered_map<int, std::vector<int>> closedBy; // masă → fețele închise de ea
	for (const auto& F : faces) {
		if (F.masses.size() != 1) continue;
		const int m = F.masses[0];
		std::unordered_set<int> mn(masses[m].nodes.begin(), masses[m].nodes.end()), at;
		std::vector<int> es;
		for (int e : F.edges) if (!staffEdge(e)) es.push_back(e);
		if (es.empty()) continue;
		auto offBand = [&](int n) {
			for (const auto& kv : rowLines) for (const auto* L : kv.second) if (lineBand(*L, nodes[n].x, nodes[n].y)) return false;
			return true;
		};
		for (int e : es) for (int n : {edges[e].a, edges[e].b}) if (mn.count(n) && offBand(n)) at.insert(n);
		if (at.size() < 2) continue;
		std::unordered_map<int, int> par;
		std::function<int(int)> fr = [&](int x) { auto it = par.find(x); if (it == par.end()) { par[x] = x; return x; } if (it->second == x) return x; const int r = fr(it->second); par[x] = r; return r; };
		auto rp = [&](int n) { return mn.count(n) ? -1 : n; };
		for (int e : es) { const int a = fr(rp(edges[e].a)), b = fr(rp(edges[e].b)); if (a != b) par[a] = b; }
		std::unordered_set<int> roots;
		for (int e : es) roots.insert(fr(rp(edges[e].a)));
		if (roots.size() == 1) closedBy[m].push_back(F.id);
	}
	for (auto& g : regions) {
		if (g.dash) { g.hollow = false; g.hasFillAlt = !g.pockets.empty(); continue; } // (capul-lob pe cerneală) liniuța cu buzunar: D5
		if (g.ring || g.holes > 0) { g.hollow = true; g.hasFillAlt = false; continue; }
		g.hollow = false;
		if (g.mass >= 0) { auto it = closedBy.find(g.mass); if (it != closedBy.end()) for (int f : it->second) if (!contains(g.pockets, f)) g.pockets.push_back(f); }
		g.hasFillAlt = !g.pockets.empty();
	}
	for (const auto& g : regions) {
		if (!g.hasFillAlt) continue;
		std::vector<int> ids;
		for (const auto& st : stems) if (contains(st.regions, g.id)) ids.push_back(st.id);
		if (!ids.empty()) signals.push_back(jobj({{"kind", jstr("umplere-ambiguă")}, {"regions", jints({g.id})}, {"stems", jints(ids)}, {"faces", jints(g.pockets)}, {"readings", jstrs({"plin", "gol"})}}));
	}

	// 5. grinzile: pe partea liberă a tijelor (nodurile de după ultimul cap, spre capătul liber)
	js::OMap<int, std::vector<int>> freeAt; // nod → tijele care îl au pe partea liberă
	for (const auto& st : stems) {
		if (st.free < 0) continue;
		const auto& n = strokes[st.stroke].nodes;
		for (int i = 0; i < (int)n.size(); i++) if (st.free == 1 ? i > st.iHi : i < st.iLo) { auto& l = freeAt.at(n[i]); if (!contains(l, st.id)) l.push_back(st.id); }
		// (lanț) partea liberă continuă peste linia portativului: în nodul liber se întâlnește exact un alt candidat, fără
		// regiune și care nu e tijă, iar în nod nu mai e nimic decât rânduri; iterativ, fără întoarcere
		if (haveFrame && strokes[st.stroke].ends.size() == 2) {
			int cur = st.stroke, fn = strokes[st.stroke].ends[st.free == 1 ? 1 : 0];
			std::unordered_set<int> seenZ{cur};
			for (;;) {
				int q = -1, nq = 0; bool other = false;
				for (int z : strokesAt[fn]) {
					if (z == cur || isStaff(z)) continue;
					const Stroke& Q = strokes[z];
					if (cand[z] && !stemOf.count(z) && !Q.closed && Q.ends.size() == 2 && (Q.ends[0] == fn || Q.ends[1] == fn) && !touchesRegion(z) && !seenZ.count(z)) { q = z; nq++; }
					else other = true;
				}
				if (nq != 1 || other) break;
				for (int m : strokes[q].nodes) { auto& l = freeAt.at(m); if (!contains(l, st.id)) l.push_back(st.id); }
				seenZ.insert(q);
				fn = strokes[q].ends[0] == fn ? strokes[q].ends[1] : strokes[q].ends[0];
				cur = q;
			}
		}
		// (C4) masa-colț de pe partea liberă e a grinzii: nodurile ei sunt pe partea liberă a tijei
		for (int i = 0; i < (int)n.size(); i++) if (st.free == 1 ? i > st.iHi : i < st.iLo) for (int mm : nodes[n[i]].masses) { auto it = regOfMass.find(mm); if (it == regOfMass.end() || !(cornerReg[it->second] || cuspReg[it->second])) continue; for (int m2 : masses[mm].nodes) { auto& l = freeAt.at(m2); if (!contains(l, st.id)) l.push_back(st.id); } }
	}
	// (bucățile: trăsături fără regiuni, nu de portativ, nu tije; o muchie de portativ CONȚINUTĂ și în banda primitivei
	//  care deține bucata e cerneala comună a grinzii cu linia: capetele muchiei sunt ale grinzii)
	struct Piece { int stroke; ISet nodes; ISet ext; }; // ext: nodurile din care bucata continuă prin cerneala comună
	std::vector<Piece> allPieces;
	for (const auto& b : strokes) {
		if (isStaff(b.id) || stemOf.count(b.id) || touchesRegion(b.id) || dashZ[b.id]) continue;
		if (cand[b.id]) continue; // (S2) un candidat de tijă nu e bucată de grindă
		if (C.symStroke[b.id] >= 0 || touchesSym(b)) continue; // (simbolurile) cerneala unui simbol și cea care pleacă din el nu e bucată de grindă
		ISet ids;
		for (int e : b.edges) if (!edges[e].lineIds.empty()) { const int id = edges[e].lineIds[0]; if (!rowOf.has(id)) ids.add(id); }
		ISet ns, ext;
		for (int n : b.nodes) ns.add(n);
		for (int n : b.nodes) for (int z : strokesAt[n]) if (isStaff(z)) for (int e : strokes[z].edges) {
			const auto& E = edges[e];
			if (E.a != n && E.b != n) continue;
			bool any = false;
			for (int id : ids.v) {
				const lines::Line* L = lineOf(id);
				if (!L) continue;
				bool all = true;
				for (const auto& q : E.points) if (!lineBand(*L, q[0], q[1])) { all = false; break; }
				if (all) { any = true; break; }
			}
			if (any) { ns.add(E.a); ns.add(E.b); ext.add(n); }
		}
		allPieces.push_back(Piece{b.id, std::move(ns), std::move(ext)});
	}
	// (bucăți legate prin noduri comune formează o grindă; contează cele care ating partea liberă a unei tije)
	std::vector<int> ppar(allPieces.size());
	for (size_t i = 0; i < ppar.size(); i++) ppar[i] = (int)i;
	auto pr = [&](int i) { while (ppar[i] != i) { ppar[i] = ppar[ppar[i]]; i = ppar[i]; } return i; };
	std::unordered_map<int, int> firstAt;
	for (size_t i = 0; i < allPieces.size(); i++) for (int n : allPieces[i].nodes.v) {
		auto it = firstAt.find(n);
		if (it != firstAt.end()) { const int l = pr((int)i); const int r = pr(it->second); ppar[l] = r; }
		else firstAt[n] = (int)i;
	}
	js::OMap<int, std::vector<int>> chains; // rădăcină → bucățile (indici), în ordinea primei apariții
	for (size_t i = 0; i < allPieces.size(); i++) chains.at(pr((int)i)).push_back((int)i);
	struct BPiece { int stroke; std::vector<int> strokes, at; };
	std::vector<BPiece> pieces;
	for (const auto& kv : chains.items) {
		std::vector<int> at;
		for (int pi : kv.second) for (int n : allPieces[pi].nodes.v) if (freeAt.has(n) && !contains(at, n)) at.push_back(n);
		if (at.empty()) continue;
		BPiece P;
		P.stroke = allPieces[kv.second[0]].stroke;
		for (int pi : kv.second) P.strokes.push_back(allPieces[pi].stroke);
		P.at = at;
		pieces.push_back(std::move(P));
	}
	// (bucățile care se întâlnesc într-un nod de pe partea liberă a unei tije sunt aceeași grindă)
	std::vector<int> bpar(pieces.size());
	for (size_t i = 0; i < bpar.size(); i++) bpar[i] = (int)i;
	auto br = [&](int i) { while (bpar[i] != i) { bpar[i] = bpar[bpar[i]]; i = bpar[i]; } return i; };
	std::unordered_map<int, int> byNode;
	for (size_t i = 0; i < pieces.size(); i++) for (int n : pieces[i].at) {
		auto it = byNode.find(n);
		if (it != byNode.end()) { const int l = br((int)i); const int r = br(it->second); bpar[l] = r; }
		else byNode[n] = (int)i;
	}
	js::OMap<int, std::vector<int>> bgroups;
	for (size_t i = 0; i < pieces.size(); i++) bgroups.at(br((int)i)).push_back((int)i);
	auto& beams = C.beams;
	for (const auto& kv : bgroups.items) {
		ISet sts;
		for (int pi : kv.second) for (int n : pieces[pi].at) for (int k : *freeAt.get(n)) sts.add(k);
		if (sts.size() < 2) continue; // o bucată prinsă de o singură tijă: steag sau grindă fracționară (LEGACY)
		CoreBeam B;
		B.id = (int)beams.size();
		ISet bs;
		for (int pi : kv.second) for (int z : pieces[pi].strokes) bs.add(z);
		B.strokes = bs.v;
		B.stems = sortedInts(sts.v);
		for (int k : B.stems) stems[k].beams.push_back(B.id);
		beams.push_back(std::move(B));
	}
	// (D-S1-2 · regula a) NUMĂRUL grinzilor dintre două tije = numărul maxim de drumuri de cerneală de grindă DISJUNCTE în
	// noduri interioare între nodurile de prindere de pe partea liberă a celor două tije (Menger: flux maxim cu nodurile
	// despicate, capacitate 1). Două grinzi topite pe o porțiune rămân două drumuri cât timp se despart; o gaură albă în
	// mijlocul unei grinzi nu se numără (drumurile ei se întâlnesc în noduri interioare). Invariant: doar drumurile grafului
	// — grosimea, distanța, paralelismul nu contează (Pen Test, Single-Pen). Strat 3 (miezul topologic).
	// Tija primește, pentru fiecare grindă, maximul peste vecinii ei; fără drum (0) rămâne 1 (prinderea însăși).
	std::map<std::pair<int, int>, int> levelOf; // (grindă, tijă) → niveluri
	for (const auto& B : beams) {
		ISet bn, be;
		for (int z : B.strokes) { for (int n : strokes[z].nodes) bn.add(n); for (int e : strokes[z].edges) be.add(e); }
		// (muchiile de rând cu ambele capete în grindă: cerneala comună a grinzii cu linia)
		for (int n : bn.v) for (int z : strokesAt[n]) if (isStaff(z)) for (int e : strokes[z].edges) if (bn.has(edges[e].a) && bn.has(edges[e].b)) be.add(e);
		std::map<int, ISet> attach; // tijă → nodurile ei de prindere pe grindă
		for (int n : bn.v) if (freeAt.has(n)) for (int k : *freeAt.get(n)) if (contains(B.stems, k)) attach[k].add(n);
		std::map<int, int> idx;
		for (size_t i = 0; i < bn.v.size(); i++) idx[bn.v[i]] = (int)i;
		const int V = (int)bn.v.size();
		const int INF = 2 * (int)be.v.size() + 1; // (mai mult decât orice flux posibil: nu limitează nimic)
		auto flow = [&](const ISet& A, const ISet& Bs) {
			// rețea: nodul i → (intrare 2i, ieșire 2i+1), capacitate 1 (∞ pe nodurile de prindere); muchia: ieșire → intrare, 1
			const int SRC = 2 * V, SNK = 2 * V + 1, NN = 2 * V + 2;
			std::vector<std::map<int, int>> cap(NN);
			for (int i = 0; i < V; i++) cap[2 * i][2 * i + 1] += (A.has(bn.v[i]) || Bs.has(bn.v[i])) ? INF : 1;
			for (int e : be.v) {
				const auto ia = idx.find(edges[e].a), ib = idx.find(edges[e].b);
				if (ia == idx.end() || ib == idx.end() || ia->second == ib->second) continue;
				cap[2 * ia->second + 1][2 * ib->second] += 1; cap[2 * ib->second + 1][2 * ia->second] += 1;
			}
			for (int n : A.v) cap[SRC][2 * idx[n]] = INF;
			for (int n : Bs.v) cap[2 * idx[n] + 1][SNK] = INF;
			int f = 0;
			for (;;) {
				std::vector<int> prev(NN, -1);
				prev[SRC] = SRC;
				std::vector<int> q{SRC};
				for (size_t h = 0; h < q.size() && prev[SNK] < 0; h++) for (const auto& kv : cap[q[h]]) if (kv.second > 0 && prev[kv.first] < 0) { prev[kv.first] = q[h]; q.push_back(kv.first); }
				if (prev[SNK] < 0) break;
				for (int x = SNK; x != SRC; x = prev[x]) { cap[prev[x]][x] -= 1; cap[x][prev[x]] += 1; }
				f++;
			}
			return f;
		};
		for (const auto& a : attach) for (const auto& b : attach) {
			if (a.first >= b.first) continue;
			bool shared = false;
			for (int n : a.second.v) if (b.second.has(n)) shared = true;
			if (shared) continue; // (aceeași prindere: nu sunt două capete de drum distincte)
			const int f = flow(a.second, b.second);
			for (int k : {a.first, b.first}) { auto& L = levelOf[{B.id, k}]; L = std::max(L, f); }
		}
	}
	for (auto& st : stems) {
		int c = 0;
		for (int b : st.beams) { const auto f = levelOf.find({b, st.id}); c += (f == levelOf.end() || f->second < 1) ? 1 : f->second; }
		st.beamCount = c;
	}

	// 5b. (grinda din punte · Blocul A, attach.hpp; mandatul §7) Grinda e legătura dintre capetele libere ale tijelor
	//     (CLAUDE.md §3); scheletul de 1 px o pierde când tija scrisă în grabă nu atinge grinda (gol de hârtie), când
	//     bucata ei a rămas candidat ori când două grinzi s-au topit într-o singură trăsătură. Aici aceeași legătură se
	//     citește pe cerneală: o PUNTE e o componentă de cerneală liberă (nu rest de linie, fără cerneală de simbol)
	//     prinsă de partea liberă a cel puțin două tije (lipită dincolo de zona capătului dinspre cap, ori la ≤ ½ S pe
	//     prelungirea capătului liber); cerneala în care stă capul unei tije nu e puntea ei.
	//     NUMĂRUL grinzilor dintre două tije vecine pe punte = mediana, pe normalele duse între ele (pas cu pas pe
	//     direcția portativului), a numărului de fâșii de cerneală de punte tăiate: două grinzi sunt două fâșii despărțite
	//     de hârtie pe cea mai mare parte a deschiderii, oricât de groase, apropiate ori înclinate. Tija ia maximul peste
	//     vecinii ei. Unde scheletul n-a văzut nicio grindă, citirea e cea din cerneală; unde scheletul a numărat altfel
	//     (drumuri disjuncte, D-S1-2), AMBELE citiri se expun (alternatives[].beamCount; Stratul 4 nu preferă niciuna) și
	//     citirea dată e cea din cerneală. Invariantul: incidența cernelii la capetele libere + numărul de traversări
	//     hârtie–cerneală pe normală (ordine, nu distanțe). Pen Test: grinzile unei note scrise în grabă rămân atâtea fâșii
	//     între aceleași două tije; nicio grosime, lungime, pantă ori pixel (S și lățimea trăsăturii, măsurate pe pagină).
	//     Semnalul `grindă-din-punte` {stems, count, skeleton, beam}.
	if (AM.ok) {
		const auto& RB = AM.ribs;
		auto onFree = [&](const CoreStem& st, const AttRibbon& r, const AttContact& a) {
			if (a.s0 < 0) return a.gap[st.free] >= 0;
			return st.free == 1 ? a.s1 > r.zone : a.s0 < r.len - r.zone;
		};
		std::vector<std::vector<int>> stemsOfComp(AM.comps.size());
		for (const auto& st : stems) {
			if (st.free < 0 || AM.ribOf[st.stroke] < 0) continue;
			const AttRibbon& r = RB[AM.ribOf[st.stroke]];
			std::vector<int> headComps;
			for (int rid : st.regions) headComps.push_back(AM.compAt(regions[rid].x, regions[rid].y));
			for (const auto& a : r.atts) if (!AM.comps[a.comp].inBand && onFree(st, r, a) && !contains(headComps, a.comp)) stemsOfComp[a.comp].push_back(st.id);
		}
		// trăsăturile din fiecare componentă (majoritatea punctelor lor de schelet): cerneala de simbol scoate componenta
		std::vector<std::vector<int>> zOfComp(AM.comps.size());
		std::vector<char> symComp(AM.comps.size(), 0);
		for (const auto& b : strokes) {
			if (isStaff(b.id) || stemOf.count(b.id)) continue;
			std::map<int, long> in; long all = 0;
			for (int e : b.edges) for (const auto& q : edges[e].points) { all++; const int c = AM.compAt(q[0], q[1]); if (c >= 0) in[c]++; }
			for (const auto& kv : in) if (2 * kv.second >= all) { zOfComp[kv.first].push_back(b.id); if (C.symStroke[b.id] >= 0) symComp[kv.first] = 1; }
		}
		auto uOfStem = [&](int k) { return AM.uOf(RB[AM.ribOf[stems[k].stroke]]); };
		// (puntea ÎNCHISĂ) o grindă se termină la tijele ei. Puntea e DESCHISĂ — și atunci nu se afirmă nimic din ea, cerneala
		// ei rămâne cum era (neexplicată, dacă scheletul n-a citit-o) — când: (i) iese dincolo de tija ei din margine cu mai
		// mult decât deschiderea dintre tijele ei din margine (o grindă stă între tijele ei; ce iese mai mult decât ține e
		// altceva ori duce la o tijă necitită); (ii) o tijă care nu e a ei, aflată la înălțimea tijelor ei, stă mai aproape
		// de capătul punții decât tija din margine (grinda poate fi și a acelei tije); (iii) o tijă care nu e a ei stă între
		// tijele ei din margine și nu e „sub grindă” (mai jos). Tija dintre tijele punții, cu cap și cu vârful liber de
		// aceeași parte ca ele, e TIJA SUB GRINDĂ (regula din build, maratonul #2: tija oprită înainte de grinda ei): puntea
		// rămâne închisă, iar tija primește a doua citire (`grindă-ambiguă`, „sub grindă” / „fără grindă”).
		// Doar ordine și comparații de lungimi măsurate pe aceeași punte (fără S, fără pixeli); semnalul `punte-deschisă`.
		std::vector<std::array<double, 3>> uv(stems.size(), {{0, 0, 0}}); // tijă → (U la mijloc, V minim, V maxim) pe panglica ei
		std::vector<char> hasUV(stems.size(), 0);
		std::vector<int> sideOf(stems.size(), 0); // de ce parte a capului e vârful liber, pe normală (0 = nedecis)
		for (const auto& st : stems) {
			if (AM.ribOf[st.stroke] < 0) continue;
			const AttRibbon& r = RB[AM.ribOf[st.stroke]];
			double lo = 0, hi = 0; bool first = true;
			for (const auto& q : r.pts) { const double V = -q[0] * AM.uy + q[1] * AM.ux; if (first) { lo = hi = V; first = false; } else { lo = std::min(lo, V); hi = std::max(hi, V); } }
			uv[st.id] = {{AM.uOf(r), lo, hi}}; hasUV[st.id] = 1;
			if (st.free >= 0) { const auto &f = st.free == 1 ? r.pts.back() : r.pts.front(), &hd = st.free == 1 ? r.pts.front() : r.pts.back(); const double d = (-f[0] * AM.uy + f[1] * AM.ux) - (-hd[0] * AM.uy + hd[1] * AM.ux); sideOf[st.id] = d > 0 ? 1 : d < 0 ? -1 : 0; }
		}
		std::map<std::pair<int, int>, std::vector<int>> bridge; // (tijă, tijă) vecine pe o punte → componentele-punte
		std::vector<std::vector<int>> underOf(AM.comps.size()); // puntea → tijele de sub ea
		for (size_t c = 0; c < stemsOfComp.size(); c++) {
			auto& v = stemsOfComp[c];
			if (v.size() < 2 || symComp[c]) { v.clear(); continue; }
			std::stable_sort(v.begin(), v.end(), [&](int a, int b) { return uOfStem(a) < uOfStem(b); });
			const AttComp& cc = AM.comps[c];
			const double uA = uv[v.front()][0], uB = uv[v.back()][0], span = uB - uA, pL = uA - cc.u0, pR = cc.u1 - uB;
			double vLo = uv[v.front()][1], vHi = uv[v.front()][2];
			int side = sideOf[v.front()];
			for (int k : v) { vLo = std::min(vLo, uv[k][1]); vHi = std::max(vHi, uv[k][2]); if (sideOf[k] != side) side = 0; }
			bool open = pL > span || pR > span;
			std::vector<int> foreign, under;
			for (const auto& st : stems) {
				if (!hasUV[st.id] || contains(v, st.id) || uv[st.id][2] < vLo || uv[st.id][1] > vHi) continue;
				const double u = uv[st.id][0];
				if (u > uA && u < uB) {
					if (side != 0 && st.free >= 0 && !st.regions.empty() && sideOf[st.id] == side) under.push_back(st.id);
					else { foreign.push_back(st.id); open = true; }
				} else if ((u <= uA && u > uA - 2 * pL) || (u >= uB && u < uB + 2 * pR)) { foreign.push_back(st.id); open = true; }
			}
			if (open) {
				signals.push_back(jobj({{"kind", jstr("punte-deschisă")}, {"stems", jints(sortedInts(v))}, {"near", jints(sortedInts(foreign))}, {"note", jstr("cerneala prinsă de capetele libere ale acestor tije nu se termină la ele (iese dincolo de tija din margine mai mult decât ține între ele, ori o tijă care nu e a ei stă în dreptul ei): nicio grindă afirmată din ea")}}));
				v.clear();
				continue;
			}
			underOf[c] = under;
			for (size_t i = 1; i < v.size(); i++) bridge[{v[i - 1], v[i]}].push_back((int)c);
		}
		std::vector<int> ink(stems.size(), 0);
		for (const auto& kv : bridge) {
			const int a = kv.first.first, b = kv.first.second;
			const AttRibbon &ra = RB[AM.ribOf[stems[a].stroke]], &rb = RB[AM.ribOf[stems[b].stroke]];
			const int hw = std::max(ra.hw, rb.hw) + 1;
			double v0 = 0, v1 = 0; bool first = true;
			for (int c : kv.second) { const AttComp& cc = AM.comps[c]; if (first) { v0 = cc.v0; v1 = cc.v1; first = false; } else { v0 = std::min(v0, cc.v0); v1 = std::max(v1, cc.v1); } }
			std::vector<int> cnt;
			for (double U = std::round(uOfStem(a)) + hw; U <= std::round(uOfStem(b)) - hw; U += 1) cnt.push_back(AM.runsAt(U, v0 - 1, v1 + 1, kv.second));
			std::sort(cnt.begin(), cnt.end());
			const int n = cnt.empty() ? 1 : std::max(1, cnt[cnt.size() >> 1]);
			ink[a] = std::max(ink[a], n); ink[b] = std::max(ink[b], n);
		}
		// legătura: puntea a cărei cerneală e deja a unei grinzi o completează; altfel e o grindă nouă
		std::unordered_map<int, int> beamOfStroke;
		for (const auto& B : beams) for (int z : B.strokes) beamOfStroke[z] = B.id;
		auto share = [&](int a, int b) { for (int x : stems[a].beams) if (contains(stems[b].beams, x)) return true; return false; };
		std::vector<char> fromInk(AM.comps.size(), 0); // punțile din care s-a făcut ori s-a completat o grindă
		for (size_t c = 0; c < stemsOfComp.size(); c++) {
			const auto& v = stemsOfComp[c];
			if (v.size() < 2) continue;
			bool all = true;
			for (size_t i = 1; i < v.size(); i++) if (!share(v[i - 1], v[i])) all = false;
			if (all) continue;
			int bid = -1;
			for (int z : zOfComp[c]) { auto it = beamOfStroke.find(z); if (it != beamOfStroke.end()) { bid = it->second; break; } }
			if (bid < 0) {
				CoreBeam B;
				B.id = (int)beams.size();
				for (int z : zOfComp[c]) if (!beamOfStroke.count(z) && !dashZ[z] && !touchesRegion(z)) B.strokes.push_back(z);
				if (B.strokes.empty()) continue; // puntea fără schelet propriu: nicio geometrie de grindă de dat (rămâne neexplicată)
				bid = B.id;
				for (int z : B.strokes) beamOfStroke[z] = bid;
				beams.push_back(std::move(B));
			}
			for (int k : v) {
				if (!contains(beams[bid].stems, k)) beams[bid].stems.push_back(k);
				if (!contains(stems[k].beams, bid)) stems[k].beams.push_back(bid);
			}
			beams[bid].stems = sortedInts(beams[bid].stems);
			fromInk[c] = 1;
		}
		for (auto& st : stems) {
			const int I = ink[st.id], E = st.beamCount;
			if (!I || st.beams.empty() || I == E) continue;
			if (E > 0 && !contains(st.altBeamCounts, E)) st.altBeamCounts.push_back(E);
			st.beamCount = I;
			signals.push_back(jobj({{"kind", jstr("grindă-din-punte")}, {"stems", jints({st.id})}, {"count", jnum(I)}, {"skeleton", jnum(E)}, {"note", jstr(E > 0 ? "numărul de fâșii de cerneală dintre tijă și vecina ei pe punte diferă de numărul de drumuri ale scheletului: ambele citiri expuse" : "grinda citită pe cerneală: puntea prinsă de capetele libere ale tijelor, nevăzută de schelet")}}));
		}
		// (tija sub o grindă din punte) a doua citire: în grupa grinzii, cu numărul de grinzi al celei mai mici dintre vecinele ei
		for (size_t c = 0; c < underOf.size(); c++) {
			if (!fromInk[c]) continue;
			for (int k : underOf[c]) {
				CoreStem& st = stems[k];
				if (!st.beams.empty() || !st.altBeamCounts.empty()) continue;
				int cl = -1, cr = -1; double ul = 0, ur = 0;
				for (int o : stemsOfComp[c]) {
					const double u = uv[o][0];
					if (u < uv[k][0] && (cl < 0 || u > ul)) { ul = u; cl = stems[o].beamCount; }
					if (u > uv[k][0] && (cr < 0 || u < ur)) { ur = u; cr = stems[o].beamCount; }
				}
				if (cl < 0 || cr < 0) continue;
				st.altBeamCounts.push_back(std::max(1, std::min(cl, cr)));
				signals.push_back(jobj({{"kind", jstr("grindă-ambiguă")}, {"stems", jints({st.id})}, {"readings", jstrs({"sub grindă", "fără grindă"})}, {"note", jstr("vârful liber al tijei stă între tijele unei grinzi citite pe cerneală, de aceeași parte, fără să o atingă")}}));
			}
		}
	}

	// 6. P2b: capetele libere a două tije pe aceeași trăsătură de portativ, care trece de amândouă
	js::OMap<int, std::vector<int>> onRow; // trăsătura de portativ → tijele cu capătul liber pe ea
	for (const auto& st : stems) {
		if (st.free < 0) continue;
		const int F = strokes[st.stroke].ends[st.free];
		for (int z : strokesAt[F]) {
			if (!isStaff(z) || strokes[z].closed || contains(strokes[z].ends, F)) continue;
			onRow.at(z).push_back(st.id);
		}
	}
	for (const auto& kv : onRow.items) {
		const auto& ids = kv.second;
		if (ids.size() < 2) continue;
		signals.push_back(jobj({{"kind", jstr("grindă-ambiguă")}, {"stems", jints(ids)}, {"stroke", jnum(kv.first)}, {"readings", jstrs({"grindă pe linie", "fără grindă"})}}));
		for (int k : ids) { auto& st = stems[k]; if (!contains(st.altBeamCounts, st.beamCount + 1)) st.altBeamCounts.push_back(st.beamCount + 1); }
	}
	// 6b. (S1-A · A3, D-S1-1 a) grinda care intră pe o linie și se TERMINĂ pe ea: un capăt al unei bucăți de grindă (din
	//     grupul legat de partea liberă a cel puțin unei tije) stă pe un rând de portativ, dar nu la o tijă. De la el, de-a
	//     lungul muchiilor aceluiași rând, primul capăt liber de tijă în fiecare direcție (ordinea pe rând, nicio
	//     distanță): dacă grupul nu atinge acea tijă, între capătul grinzii și ea e numai cerneala rândului — dacă grinda
	//     continuă pe linie până la ea nu se poate citi (Single-Pen, ca la P2b). Ambele citiri, niciuna aleasă (Stratul 4:
	//     o grindă în plus pe toate tijele numite sau pe niciuna). Rândul (Stratul 2), nu trăsătura: aceeași linie poate
	//     avea mai multe primitive, deci mai multe trăsături. Nu e un capăt: nodul din care bucata continuă prin cerneala
	//     comună cu linia (ext, banda de mai sus) sau prin altă bucată a aceluiași grup.
	{
		std::unordered_map<int, std::vector<int>> freeEndAt; // nod → tijele al căror capăt liber e acolo
		for (const auto& st : stems) if (st.free >= 0) freeEndAt[strokes[st.stroke].ends[st.free]].push_back(st.id);
		std::unordered_map<int, std::vector<int>> edgesAt; // nod → muchiile lui
		for (const auto& E : edges) { edgesAt[E.a].push_back(E.id); if (E.b != E.a) edgesAt[E.b].push_back(E.id); }
		auto sameRow = [&](int sid, const RowRef& R) { const RowRef& Q = rowOfStroke[sid]; return Q.staff == R.staff && Q.row == R.row; };
		std::unordered_map<int, int> pieceOfStroke;
		for (size_t i = 0; i < allPieces.size(); i++) pieceOfStroke[allPieces[i].stroke] = (int)i;
		for (const auto& kv : bgroups.items) {
			ISet reached;
			for (int pi : kv.second) for (int n : pieces[pi].at) for (int k : *freeAt.get(n)) reached.add(k);
			std::vector<int> members; // bucățile grupului (indici în allPieces)
			for (int pi : kv.second) for (int z0 : pieces[pi].strokes) members.push_back(pieceOfStroke.at(z0));
			ISet more; int onStroke = -1;
			for (int m : members) {
				const int z0 = allPieces[m].stroke;
				if (strokes[z0].closed) continue;
				for (int n : strokes[z0].ends) {
					if (freeAt.has(n) || allPieces[m].ext.has(n)) continue; // capătul e la o tijă / continuă prin cerneala comună
					bool goesOn = false; // altă bucată a grupului continuă din n
					for (int q : members) if (q != m && allPieces[q].nodes.has(n)) { goesOn = true; break; }
					if (goesOn) continue;
					for (int z : strokesAt[n]) {
						if (!isStaff(z)) continue;
						const RowRef R = rowOfStroke[z];
						// de la n, pe muchiile rândului R; fiecare drum se oprește la primul capăt liber de tijă
						std::vector<int> st{n}; std::unordered_set<int> seenN{n};
						while (!st.empty()) {
							const int v = st.back(); st.pop_back();
							if (v != n) { auto f = freeEndAt.find(v); if (f != freeEndAt.end()) { for (int k : f->second) if (!reached.has(k) && more.add(k)) onStroke = z; continue; } }
							for (int e : edgesAt[v]) {
								if (!sameRow(strokeOf[e], R)) continue;
								const int o = edges[e].a == v ? edges[e].b : edges[e].a;
								if (seenN.insert(o).second) st.push_back(o);
							}
						}
					}
				}
			}
			if (!more.size()) continue;
			ISet ids;
			for (int k : reached.v) ids.add(k);
			for (int k : more.v) ids.add(k);
			const std::vector<int> sid = sortedInts(ids.v);
			signals.push_back(jobj({{"kind", jstr("grindă-ambiguă")}, {"stems", jints(sid)}, {"stroke", jnum(onStroke)}, {"readings", jstrs({"grindă pe linie", "fără grindă"})}, {"note", jstr("grinda intră pe linie și se termină pe ea, nu la o tijă")}}));
			for (int k : sid) { auto& stm = stems[k]; if (!contains(stm.altBeamCounts, stm.beamCount + 1)) stm.altBeamCounts.push_back(stm.beamCount + 1); }
		}
	}

	// 7. barele de măsură: fără regiuni, nu tijă sau grindă, atinge în ordine toate cele 5 rânduri ale unui portativ
	// (pata unui vârf comun nu e cap, dar rămâne regiune aici: o trăsătură care o atinge — masă sau inel din afară — nu e bară)
	std::unordered_set<int> beamStroke;
	for (const auto& B : beams) for (int z : B.strokes) beamStroke.insert(z);
	auto touchesCusp = [&](const Stroke& s) {
		for (int n : s.nodes) {
			for (int m : nodes[n].masses) { auto it = regOfMass.find(m); if (it != regOfMass.end() && cuspReg[it->second] && !symReg[it->second]) return true; }
			auto ra = ringAt.find(n);
			if (ra != ringAt.end()) for (int r : ra->second) if (cuspReg[r] && !symReg[r]) for (int e : s.edges) if (!regions[r].edges.has(e)) return true;
		}
		return false;
	};
	for (const auto& s : strokes) {
		if (isStaff(s.id) || stemOf.count(s.id) || beamStroke.count(s.id) || s.closed || touchesRegion(s.id) || touchesCusp(s) || C.symStroke[s.id] >= 0) continue;
		js::OMap<int, std::vector<int>> seq; // portativ → rândurile atinse, în ordinea de pe trăsătură
		for (int n : s.nodes) for (int z : strokesAt[n]) {
			const RowRef R = rowOfStroke[z];
			if (R.staff < 0) continue;
			auto& q = seq.at(R.staff);
			if (q.empty() || q.back() != R.row) q.push_back(R.row);
		}
		std::vector<int> staves;
		for (const auto& kv : seq.items) {
			const auto& q = kv.second;
			std::vector<int> u = q;
			std::sort(u.begin(), u.end());
			u.erase(std::unique(u.begin(), u.end()), u.end());
			if (u.size() < 5) continue;
			bool up = true, down = true;
			for (size_t i = 1; i < q.size(); i++) { if (q[i] < q[i - 1]) up = false; if (q[i] > q[i - 1]) down = false; }
			if (up || down) staves.push_back(kv.first);
		}
		if (staves.empty() && haveFrame && isTr[s.id]) {
			// (sprint MUSCIMA · bara prin geometria rândurilor) Portativele din imagine (Blocul 1) au rânduri fără trăsături în
			// graf: acolo incidența nu vede liniile pe care bara le taie. Invariantul: pozițiile pe portativ ale nodurilor
			// trăsăturii (în S, din geometria portativului, orice rotație) trec MONOTON de la un spațiu exterior la celălalt —
			// capetele la liniile exterioare, |poz| între 1,5 (mijlocul spațiului exterior) și 2,5 (½ spațiu dincolo de linie) —
			// și ambele capete sunt LIBERE (acolo nu stă altă cerneală decât rândurile). Garda capetelor și fereastra resping,
			// nu inventează: o bară care atinge alt simbol la capăt ori depășește mult portativul rămâne necitită (cerneala
			// rămâne neexplicată); coada unei chei e legată de restul cheii, tija unei note își poartă capul la un capăt.
			const int k = provK((nodes[s.ends[0]].x + nodes[s.ends[1]].x) / 2, (nodes[s.ends[0]].y + nodes[s.ends[1]].y) / 2);
			bool freeEnds = k >= 0;
			for (int h : s.ends) for (int z : strokesAt[h]) if (z != s.id && !isStaff(z)) freeEnds = false;
			if (freeEnds) {
				const GStaff& St = SG->staves[k];
				std::vector<double> ps;
				for (int n : s.nodes) ps.push_back(staffPosProv(St, nodes[n].x * SG->d0[0] + nodes[n].y * SG->d0[1], nodes[n].x * SG->n0[0] + nodes[n].y * SG->n0[1]));
				bool up = true, down = true;
				for (size_t i = 1; i < ps.size(); i++) { if (ps[i] < ps[i - 1]) up = false; if (ps[i] > ps[i - 1]) down = false; }
				const double a = std::min(ps.front(), ps.back()), b = std::max(ps.front(), ps.back());
				if ((up || down) && a <= -1.5 && a >= -2.5 && b >= 1.5 && b <= 2.5) staves.push_back(k);
			}
		}
		if (!staves.empty()) C.bars.push_back(CoreBar{(int)C.bars.size(), s.id, staves});
	}
	// (b6 · sprint MUSCIMA) cerneala de tijă: candidații (T, P, ne-bară) care nu sunt scara unei alterații ori un vârf comun —
	// dacă rămân neexplicați, pot fi tija unei note necitite (Stratul 4 nu afirmă măsura pe care o acoperă)
	// — doar forma unei tije izolate: fără regiune și fără contact de tijă, curată (în interior o ating doar rânduri ori
	// trăsături de-a lungul portativului fără regiune), cu ambele capete libere de altă cerneală decât rândurile și cel
	// puțin un capăt în hârtie (vârful liber al unei tije). Cerneala unei chei, a unei cifre, a unei acolade e legată la
	// capete ori încrucișată de alte trăsături transversale; bucata unei curbe tăiate de două linii are capetele pe linii.
	// Garda doar oprește afirmații (nu creează conținut).
	C.stemInk.assign(strokes.size(), 0);
	for (const auto& s : strokes) {
		if (!cand[s.id] || ladder[s.id] || cuspZ[s.id] || s.closed || s.ends.size() != 2 || stemOf.count(s.id) || !contactsOf(s).empty()) continue;
		bool clean = true;
		for (size_t i = 1; i + 1 < s.nodes.size() && clean; i++) for (int z : strokesAt[s.nodes[i]]) if (z != s.id && !isStaff(z) && (cand[z] || isTr[z] || touchesRegion(z))) { clean = false; break; }
		if (!clean) continue;
		bool tips = true, paper = false;
		for (int h : s.ends) { for (int z : strokesAt[h]) if (z != s.id && !isStaff(z)) tips = false; if (strokesAt[h].size() == 1) paper = true; }
		if (tips && paper) C.stemInk[s.id] = 1;
	}
	// (b7 · sprint MUSCIMA) cerneala de cap: masele de mărimea unui cap — raza discului înscris ≥ 0,2 S (S al portativului cel
	// mai apropiat, calibrat pe pagină; aceeași măsură ca la SENS-mărime și la tija curată cu cap prin gol), nu colțul
	// grindă–tijă și nu un vârf comun. Dacă rămân neexplicate, pot fi capul unei note necitite (Stratul 4 nu afirmă măsura pe
	// care o acoperă). Garda doar oprește afirmații (nu creează conținut).
	C.headInk.assign(masses.size(), 0);
	if (haveFrame) for (const auto& M : masses) {
		auto it = regOfMass.find(M.id);
		if (it != regOfMass.end() && (cornerReg[it->second] || cuspReg[it->second])) continue;
		if (C.symMass[M.id] >= 0) continue; // (simbolurile) cerneala unei chei nu e cap posibil
		const int k = provK(M.x, M.y);
		if (k < 0) continue;
		double rm = 0;
		for (const auto& lb : M.lobes) rm = std::max(rm, lb.r);
		if (rm >= 0.2 * SG->staves[k].S) C.headInk[M.id] = 1;
	}
	for (auto& sg : ladderSignals) C.signals.push_back(std::move(sg)); // după semnalele de mai sus: indicii lor nu se mută
	for (auto& sg : cuspSignals) C.signals.push_back(std::move(sg));   // (vârful comun) după scară
	for (auto& sg : symSignals) C.signals.push_back(std::move(sg));    // (simbolurile din imagine) la sfârșit
	if (AM.ok) C.att = std::make_shared<const AttMap>(std::move(AM)); // (pauza de măsură: build() citește componentele libere)
	return C;
}

} // namespace relations
