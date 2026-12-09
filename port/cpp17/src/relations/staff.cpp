// IDSR · port C++17 · relations.js staffCore (Pasul 2.4; D7, D12) și staffGeometry. Portativul DOAR din incidențele
// trăsăturilor: propunătorul (secvența întreagă de atingeri = exact 5 trăsături deschise care nu se ating), unirea
// propunerilor, martorii (≥ 2, D12 ii), extinderea portativelor valide, conflictele expuse (D12 iii). Geometria vine
// după, doar pentru ieșire și ordine.
// Sisteme cu mai multe portative (M1; D-M1, D-M2): Etapa A e regula de mai sus; Etapa B rulează doar dacă o bară comună
// a k portative — un LANȚ de 5k atingeri — nu e explicată de Etapa A, și o împarte în k propuneri, blocurile ei consecutive
// de câte 5. La conflict, un candidat infirmat de cerneală (separarea rândurilor, continuarea rândului prin cap) cade
// singur; candidații infirmați ai unei componente de conflicte se expun într-un singur semnal agregat.
#pragma STDC FP_CONTRACT OFF

#include <functional>
#include <map>
#include <set>

#include "relations.hpp"

namespace relations {

// secvența atingerilor de-a lungul unei trăsături (fiecare atingere o dată pe loc)
static std::vector<int> touchSeq(const Topo& T, const Stroke& s) {
	std::vector<int> q;
	for (int n : s.nodes) for (int z : T.strokesAt[n]) if (z != s.id && (q.empty() || q.back() != z)) q.push_back(z);
	return q;
}

// gate == nullptr: Etapa A (propunătorul = exact 5); altfel Etapa B: și lanțurile de 5k (k ≥ 2) fără niciun membru marcat
// în gate (rândurile și martorii portativelor Etapei A neinfirmate). contested (doar pentru poartă): pentru fiecare portativ
// al ieșirii, dacă cerneala îl infirmă (aceleași reguli ca la conflict) — nu schimbă ieșirea
static StaffCore staffCoreImpl(const Topo& T, const std::vector<char>* gate, std::vector<char>* contested) {
	const auto& strokes = T.strokes;
	const auto& strokesAt = T.strokesAt;
	const auto& nodes = T.g->nodes;
	const int N = (int)strokes.size();
	// atingerile fiecărei trăsături (o mulțime: aici contează doar apartenența)
	std::vector<std::vector<int>> touchSet(N);
	for (const auto& s : strokes) {
		auto& z = touchSet[s.id];
		for (int n : s.nodes) for (int t : strokesAt[n]) if (t != s.id) z.push_back(t);
		std::sort(z.begin(), z.end());
		z.erase(std::unique(z.begin(), z.end()), z.end());
	}
	auto touch = [&](int a, int b) { return std::binary_search(touchSet[a].begin(), touchSet[a].end(), b); };
	// secvența atingerilor de-a lungul unei trăsături (fiecare atingere o dată pe loc)
	std::vector<std::vector<int>> seqs(N);
	for (const auto& s : strokes) seqs[s.id] = touchSeq(T, s);
	auto apart = [&](const int* w, int len) {
		for (int i = 0; i < len; i++) for (int j = i + 1; j < len; j++) if (w[i] == w[j]) return false;
		for (int i = 0; i < len; i++) if (strokes[w[i]].closed) return false;
		for (int i = 0; i < len; i++) for (int j = i + 1; j < len; j++) if (touch(w[i], w[j])) return false;
		return true;
	};
	// 1. propunerile: secvența întreagă a unei trăsături deschise = exact 5 trăsături deschise, distincte, care nu se ating.
	//    Etapa B (M1, D-M1): și un LANȚ de 5k (k ≥ 2) — bara comună a k portative — fără niciun membru explicat de Etapa A:
	//    k propuneri, blocurile CONSECUTIVE de câte 5 (ordinea atingerilor; capetele lanțului fixează faza, nu se alege nicio
	//    fereastră). Fiecare bloc rămâne o propunere ca oricare alta: unirea, martorii (D12 ii) și conflictele o judecă la fel.
	struct Prop { int w; std::vector<int> m; };
	std::vector<Prop> props;
	for (const auto& s : strokes) {
		const auto& q = seqs[s.id];
		if (s.closed || q.size() < 5 || q.size() % 5 != 0) continue;
		if (q.size() > 5) {
			if (!gate) continue;
			bool explained = false;
			for (int z : q) if ((*gate)[z]) explained = true;
			if (explained) continue;
		}
		if (!apart(q.data(), (int)q.size())) continue;
		for (size_t b = 0; b < q.size(); b += 5) props.push_back(Prop{s.id, std::vector<int>(q.begin() + b, q.begin() + b + 5)});
	}
	// 2. continuările: stricte = se termină în același nod sau pe aceeași masă; largi = și una se termină pe un nod al celeilalte
	std::map<long long, std::vector<int>> ending; // ('n' + nod) → 2·nod, ('m' + masă) → 2·masă + 1
	for (const auto& s : strokes) if (!s.closed) for (int n : s.ends) {
		ending[2LL * n].push_back(s.id);
		for (int m : nodes[n].masses) ending[2LL * m + 1].push_back(s.id);
	}
	std::vector<std::set<int>> strict(N), loose(N);
	for (const auto& kv : ending) for (int a : kv.second) for (int b : kv.second) if (a != b) { strict[a].insert(b); loose[a].insert(b); }
	for (const auto& s : strokes) if (!s.closed) for (int n : s.ends) for (int z : strokesAt[n]) if (z != s.id && !strokes[z].closed) { loose[s.id].insert(z); loose[z].insert(s.id); }
	// drumul de continuări de la `from` la o trăsătură din `to`, fără cele interzise: interiorul (fără capete) sau nimic
	auto path = [&](int from, const std::function<bool(int)>& to, const std::vector<char>& forbid, const std::vector<std::set<int>>& C, std::vector<int>& out) -> bool {
		std::vector<int> prev(N, -2), q{from};
		prev[from] = -1;
		for (size_t h = 0; h < q.size(); h++) for (int y : C[q[h]]) { // (în ordinea crescătoare a id-urilor)
			if (prev[y] != -2 || forbid[y]) continue;
			prev[y] = q[h];
			if (to(y)) { out.clear(); for (int z = prev[y]; z != -1 && z != from; z = prev[z]) out.push_back(z); return true; }
			q.push_back(y);
		}
		return false;
	};
	using Rows = std::array<ISet, 5>;
	// (interzise pentru rangul k: celelalte ranguri, martorii și orice trăsătură care atinge alt rang — o transversală)
	auto forbidFor = [&](const Rows& rows, int k, const std::vector<int>& wit) {
		std::vector<char> f(N, 0);
		for (int w : wit) f[w] = 1;
		for (int j = 0; j < 5; j++) {
			if (j == k) continue;
			for (int y : rows[j].v) { f[y] = 1; for (int z : touchSet[y]) if (!rows[k].has(z)) f[z] = 1; }
		}
		return f;
	};
	// 3. propunerile care sunt același portativ
	struct Group { Rows rows; ISet wit; std::vector<int> props; ISet witnesses; };
	std::vector<Group> groups;
	auto joined = [&](const Group& G, const Prop& P, Rows& out) -> bool {
		const std::vector<int> rev(P.m.rbegin(), P.m.rend());
		for (const std::vector<int>* mp : {&P.m, &rev}) {
			const auto& m = *mp;
			bool skip = false;
			for (const auto& r : G.rows) if (r.has(P.w)) skip = true;
			for (int z : m) if (G.wit.has(z)) skip = true;
			if (skip) continue;
			bool otherRank = false; // aceeași trăsătură pe alt rang
			for (int k = 0; k < 5; k++) for (int j = 0; j < 5; j++) if (j != k && G.rows[j].has(m[k])) otherRank = true;
			if (otherRank) continue;
			bool anySame = false;
			for (int k = 0; k < 5; k++) if (G.rows[k].has(m[k])) anySame = true;
			if (!anySame) {
				ISet wit = G.wit;
				wit.add(P.w);
				bool all = true;
				for (int k = 0; k < 5 && all; k++) {
					Rows rows;
					for (int j = 0; j < 5; j++) { rows[j] = G.rows[j]; if (j != k) rows[j].add(m[j]); }
					std::vector<int> tmp;
					if (!path(m[k], [&](int y) { return G.rows[k].has(y); }, forbidFor(rows, k, wit.v), loose, tmp)) all = false;
				}
				if (!all) continue;
			}
			Rows rows;
			for (int k = 0; k < 5; k++) { rows[k] = G.rows[k]; rows[k].add(m[k]); }
			bool bad = false;
			for (int i = 0; i < 5 && !bad; i++) for (int j = i + 1; j < 5 && !bad; j++) for (int a : rows[i].v) {
				bool any = false;
				for (int b : rows[j].v) if (touch(a, b)) { any = true; break; }
				if (any) { bad = true; break; }
			}
			if (!bad) { out = rows; return true; }
		}
		return false;
	};
	for (const auto& P : props) {
		int gi = -1;
		Rows rows;
		for (size_t h = 0; h < groups.size(); h++) if (joined(groups[h], P, rows)) { gi = (int)h; break; }
		if (gi >= 0) { auto& G = groups[gi]; G.rows = rows; G.wit.add(P.w); G.props.push_back(P.w); }
		else {
			Group G;
			for (int k = 0; k < 5; k++) G.rows[k].add(P.m[k]);
			G.wit.add(P.w);
			G.props.push_back(P.w);
			groups.push_back(std::move(G));
		}
	}
	// 4. martorii (propunătorii + transversalele pure)
	auto witnessesOf = [&]() {
		std::vector<char> anyRow(N, 0);
		for (const auto& G : groups) for (const auto& r : G.rows) for (int z : r.v) anyRow[z] = 1;
		for (auto& G : groups) {
			G.witnesses = G.wit;
			std::vector<int> rankOf(N, -1);
			for (int k = 0; k < 5; k++) for (int z : G.rows[k].v) rankOf[z] = k;
			for (const auto& s : strokes) {
				if (s.closed || rankOf[s.id] >= 0 || G.witnesses.has(s.id) || seqs[s.id].empty()) continue;
				bool all = true;
				for (int z : seqs[s.id]) if (!anyRow[z]) { all = false; break; }
				if (!all) continue;
				std::vector<int> q;
				for (int z : seqs[s.id]) if (rankOf[z] >= 0 && (q.empty() || q.back() != rankOf[z])) q.push_back(rankOf[z]);
				std::vector<int> u = q;
				std::sort(u.begin(), u.end());
				u.erase(std::unique(u.begin(), u.end()), u.end());
				bool up = true, down = true;
				for (size_t i = 1; i < q.size(); i++) { if (!(q[i] > q[i - 1])) up = false; if (!(q[i] < q[i - 1])) down = false; }
				if (u.size() == 5 && (up || down)) G.witnesses.add(s.id);
			}
		}
	};
	witnessesOf();
	auto valid = [](const Group& G) { return G.witnesses.size() >= 2; };
	// 5. extinderea portativelor valide prin ferestrele altor trăsături
	for (bool changed = true; changed;) {
		changed = false;
		std::vector<char> role(N, 0);
		for (const auto& G : groups) if (valid(G)) { for (const auto& r : G.rows) for (int z : r.v) role[z] = 1; for (int z : G.witnesses.v) role[z] = 1; }
		for (const auto& W : strokes) {
			const auto& q = seqs[W.id];
			if (W.closed || q.size() < 5) continue;
			// (atinse doar într-un capăt al lui W în care se termină și ele: nu sunt traversate de W)
			std::unordered_map<int, std::vector<int>> at;
			for (int n : W.nodes) for (int z : strokesAt[n]) if (z != W.id) at[z].push_back(n);
			auto endOnly = [&](int z) {
				for (int n : at[z]) if (!contains(W.ends, n) || !contains(strokes[z].ends, n)) return false;
				return true;
			};
			for (auto& G : groups) {
				if (!valid(G)) continue;
				bool inRow = false;
				for (const auto& r : G.rows) if (r.has(W.id)) inRow = true;
				if (inRow) continue;
				for (size_t i = 0; i + 5 <= q.size(); i++) {
					if (!apart(&q[i], 5)) continue;
					const std::vector<int> fw(q.begin() + i, q.begin() + i + 5), bw(fw.rbegin(), fw.rend());
					for (const std::vector<int>* mp : {&fw, &bw}) {
						const auto& m = *mp;
						int known = 0;
						for (int k = 0; k < 5; k++) if (G.rows[k].has(m[k])) known++;
						if (known < 2) continue;
						bool clash = false;
						for (int k = 0; k < 5; k++) if (!G.rows[k].has(m[k]) && role[m[k]]) clash = true;
						if (clash) continue;
						auto rk = [&](int z) {
							for (int j = 0; j < 5; j++) if (m[j] == z) return j;
							for (int k = 0; k < 5; k++) if (G.rows[k].has(z)) return k;
							return -1;
						};
						std::vector<int> rr;
						for (int z : q) { const int r = rk(z); if (r >= 0 && (rr.empty() || rr.back() != r)) rr.push_back(r); }
						bool up = true, down = true;
						for (size_t i2 = 1; i2 < rr.size(); i2++) { if (!(rr[i2] > rr[i2 - 1])) up = false; if (!(rr[i2] < rr[i2 - 1])) down = false; }
						if (!up && !down) continue;
						for (int k = 0; k < 5; k++) { const int z = m[k]; if (!G.rows[k].has(z) && !endOnly(z)) { G.rows[k].add(z); role[z] = 1; changed = true; } }
					}
				}
			}
		}
		// (linia întreruptă de o trăsătură Z: o bucată a rândului k se termină pe Z în nodul a, iar Y se termină pe Z în
		//  același nod — dacă Z e martor — sau în nodul vecin al lui a pe Z; Y continuă rândul dacă e singura acolo și nu
		//  atinge alt rang)
		for (auto& G : groups) {
			if (!valid(G)) continue;
			for (const auto& Z : strokes) {
				bool inRow = false;
				for (const auto& r : G.rows) if (r.has(Z.id)) inRow = true;
				if (inRow) continue;
				auto endsAt = [&](int n) {
					std::vector<int> out;
					for (int y : strokesAt[n]) if (y != Z.id && !strokes[y].closed && contains(strokes[y].ends, n)) out.push_back(y);
					return out;
				};
				auto through = [&](int n) { return n >= 0 && !contains(Z.ends, n); }; // (Z trece prin nod; în capătul ei nu taie nimic)
				for (size_t i = 0; i < Z.nodes.size(); i++) {
					const int a = Z.nodes[i];
					if (!through(a)) continue;
					const std::vector<int> ea = endsAt(a);
					int k = -1;
					for (int kk = 0; kk < 5 && k < 0; kk++) for (int x : ea) if (G.rows[kk].has(x)) { k = kk; break; }
					if (k < 0) continue;
					const std::vector<char> f = forbidFor(G.rows, k, G.witnesses.v);
					std::vector<int> bs;
					if (G.witnesses.has(Z.id)) bs.push_back(a);
					const int prv = i > 0 ? Z.nodes[i - 1] : -1, nxt = i + 1 < Z.nodes.size() ? Z.nodes[i + 1] : -1;
					for (int b : {prv, nxt}) if (through(b) && b != a) bs.push_back(b);
					for (int b : bs) {
						std::vector<int> ys;
						for (int y : endsAt(b)) if (!G.rows[k].has(y)) ys.push_back(y);
						if (ys.size() == 1 && !role[ys[0]] && !f[ys[0]]) { G.rows[k].add(ys[0]); role[ys[0]] = 1; changed = true; }
					}
				}
			}
		}
		if (changed) witnessesOf();
	}
	// 6. bucățile dintre două bucăți ale aceluiași rând, legate capăt–capăt
	for (auto& G : groups) {
		if (!valid(G)) continue;
		for (int k = 0; k < 5; k++) for (bool again = true; again;) {
			again = false;
			const std::vector<int> r = G.rows[k].v;
			const std::vector<char> f = forbidFor(G.rows, k, G.witnesses.v);
			for (size_t i = 1; i < r.size(); i++) {
				std::vector<int> p;
				const int target = r[i];
				if (path(r[0], [&](int y) { return y == target; }, f, strict, p)) for (int z : p) if (G.rows[k].add(z)) again = true;
			}
		}
	}
	witnessesOf();
	// 7. validarea și conflictele (D12 iii). La conflict — și numai acolo (D-M2: infirmarea nu e un criteriu de identitate) —
	//    un candidat infirmat de cerneală cade singur:
	//    (separarea)   rândurile unui portativ sunt ordonate: rangul k separă rangurile k − 1 și k + 1, deci o trăsătură care,
	//                  în ordinea atingerilor ei, trece de la rangul r la rangul r ± 2 fără rangul dintre ele îl infirmă;
	//    (continuarea) un rând trece printr-un cap: dacă o bucată a rangului k se termină pe o masă, altă bucată a aceluiași
	//                  rang se termină tot pe ea (o tijă se termină în cap și nu continuă) — altfel candidatul e infirmat.
	//    Doi candidați neinfirmați în conflict se exclud amândoi și se expun (portative-în-conflict), ca până acum; un candidat
	//    infirmat cade (și când celălalt e infirmat și el). Starea fiecăruia se calculează o dată, înaintea perechilor:
	//    rezultatul nu depinde de ordinea lor.
	StaffCore out;
	std::vector<int> ok;
	for (size_t i = 0; i < groups.size(); i++) if (valid(groups[i])) ok.push_back((int)i);
	std::vector<char> bad(groups.size(), 0);
	auto rowsJV = [&](const Group& G) { std::vector<JV> a; for (const auto& r : G.rows) a.push_back(jints(sortedInts(r.v))); return jarr(a); };
	struct Refute { int by = -1; const char* rule = ""; };
	auto refuted = [&](const Group& G) -> Refute {
		std::vector<int> rk(N, -1);
		for (int k = 0; k < 5; k++) for (int z : G.rows[k].v) rk[z] = k;
		for (int k = 0; k < 5; k++) for (int z : G.rows[k].v) for (int n : strokes[z].ends) for (int m : nodes[n].masses) {
			bool cont = false;
			for (int z2 : G.rows[k].v) if (z2 != z) for (int n2 : strokes[z2].ends) for (int m2 : nodes[n2].masses) if (m2 == m) cont = true;
			if (!cont) return Refute{z, "continuare"};
		}
		for (const auto& s : strokes) {
			if (rk[s.id] >= 0) continue;
			int last = -1;
			for (int z : seqs[s.id]) {
				const int r = rk[z];
				if (r < 0) continue;
				if (last >= 0 && (r - last >= 2 || last - r >= 2)) return Refute{s.id, "separare"};
				last = r;
			}
		}
		return Refute{};
	};
	struct Clash { int a, b; std::vector<int> shared; };
	std::vector<Clash> clashes;
	for (size_t i = 0; i < ok.size(); i++) for (size_t j = i + 1; j < ok.size(); j++) {
		const Group &A = groups[ok[i]], &B = groups[ok[j]];
		ISet rowsA, rowsB;
		for (const auto& r : A.rows) for (int z : r.v) rowsA.add(z);
		for (const auto& r : B.rows) for (int z : r.v) rowsB.add(z);
		std::vector<int> shared;
		for (int z : rowsA.v) if (rowsB.has(z) || B.witnesses.has(z)) shared.push_back(z);
		for (int z : rowsB.v) if (A.witnesses.has(z)) shared.push_back(z);
		if (!shared.empty()) clashes.push_back(Clash{ok[i], ok[j], shared});
	}
	std::vector<Refute> ref(groups.size());
	std::vector<char> clashed(groups.size(), 0);
	for (const auto& C : clashes) clashed[C.a] = clashed[C.b] = 1;
	for (size_t gi = 0; gi < groups.size(); gi++) if (clashed[gi]) ref[gi] = refuted(groups[gi]);
	// (componentele de conflicte: barele comune leagă candidații portativelor unui sistem — un singur semnal agregat pe
	//  componentă, nu câte unul pe candidat infirmat)
	std::vector<int> cpar(groups.size());
	for (size_t gi = 0; gi < cpar.size(); gi++) cpar[gi] = (int)gi;
	auto croot = [&](int x) { while (cpar[x] != x) { cpar[x] = cpar[cpar[x]]; x = cpar[x]; } return x; };
	std::map<int, ISet> refutedStrokes; // componentă → trăsăturile comune ale conflictelor cu un candidat infirmat
	for (const auto& C : clashes) {
		cpar[croot(C.a)] = croot(C.b);
		const bool ra = ref[C.a].by >= 0, rb = ref[C.b].by >= 0;
		if (ra) bad[C.a] = 1;
		if (rb) bad[C.b] = 1;
		if (ra || rb) continue;
		bad[C.a] = 1; bad[C.b] = 1;
		ISet u;
		for (int z : C.shared) u.add(z);
		std::vector<JV> cands;
		for (const Group* G : {&groups[C.a], &groups[C.b]}) cands.push_back(jobj({{"rows", rowsJV(*G)}, {"witnesses", jints(sortedInts(G->witnesses.v))}}));
		out.signals.push_back(jobj({{"kind", jstr("portative-în-conflict")}, {"candidates", jarr(cands)}, {"strokes", jints(sortedInts(u.v))}}));
	}
	for (const auto& C : clashes) if (ref[C.a].by >= 0 || ref[C.b].by >= 0) for (int z : C.shared) refutedStrokes[croot(C.a)].add(z);
	std::map<int, std::vector<int>> refutedOf; // componentă → candidații infirmați, în ordinea lor
	for (int gi : ok) if (ref[gi].by >= 0) refutedOf[croot(gi)].push_back(gi);
	for (const auto& kv : refutedOf) {
		std::vector<JV> cands;
		for (int gi : kv.second) cands.push_back(jobj({{"rows", rowsJV(groups[gi])}, {"witnesses", jints(sortedInts(groups[gi].witnesses.v))}, {"by", jnum(ref[gi].by)}, {"rule", jstr(ref[gi].rule)}}));
		out.signals.push_back(jobj({{"kind", jstr("portative-infirmate")}, {"count", jnum((int)kv.second.size())}, {"candidates", jarr(cands)}, {"strokes", jints(sortedInts(refutedStrokes[kv.first].v))},
			{"note", jstr("candidați în conflict infirmați de cerneală: o trăsătură sare peste un rând (separare) sau un rând se oprește într-un cap fără să continue (continuare)")}}));
	}
	std::vector<char> roleOk(N, 0);
	for (int gi : ok) { for (const auto& r : groups[gi].rows) for (int z : r.v) roleOk[z] = 1; for (int z : groups[gi].witnesses.v) roleOk[z] = 1; }
	for (const auto& G : groups) {
		if (valid(G)) continue;
		bool touched = false;
		for (const auto& r : G.rows) for (int z : r.v) if (roleOk[z]) touched = true;
		for (int z : G.witnesses.v) if (roleOk[z]) touched = true;
		if (touched) continue;
		out.signals.push_back(jobj({{"kind", jstr("portativ-nedetectabil")}, {"rows", rowsJV(G)}, {"witnesses", jints(sortedInts(G.witnesses.v))}, {"note", jstr("un singur martor (D7, D12 ii)")}}));
	}
	for (int gi : ok) {
		if (bad[gi]) continue;
		if (contested) contested->push_back(ref[gi].by >= 0 || (!clashed[gi] && refuted(groups[gi]).by >= 0) ? 1 : 0);
		CoreStaff St;
		for (int k = 0; k < 5; k++) St.rows[k] = sortedInts(groups[gi].rows[k].v);
		St.witnesses = sortedInts(groups[gi].witnesses.v);
		St.proposers = groups[gi].props;
		out.staves.push_back(std::move(St));
	}
	// (contradicție expusă, nu rezolvată: o bucată de rând care atinge o bucată a altui rang — „himera” din Stratul 1)
	for (const auto& St : out.staves) for (int i = 0; i < 5; i++) for (int j = i + 1; j < 5; j++) for (int a : St.rows[i]) for (int b : St.rows[j]) if (touch(a, b))
		out.signals.push_back(jobj({{"kind", jstr("rânduri-atinse")}, {"strokes", jints({a, b})}, {"note", jstr("două rânduri ale aceluiași portativ se ating")}}));
	return out;
}

// Etapa A = regula de până acum. Etapa B (M1, D-M1) rulează DOAR dacă există un lanț de 5k atingeri (k ≥ 2) fără niciun
// membru explicat de Etapa A — rând sau martor al unui portativ al ei pe care cerneala NU-l infirmă — bara comună a unui
// sistem pe care Etapa A nu-l vede; altfel ieșirea e exact a Etapei A. (Un portativ al Etapei A infirmat de cerneală nu
// explică un lanț: e dualul D12 al barelor comune și al tijelor, nevăzut în conflict doar pentru că portativele adevărate
// lipsesc din Etapa A. Infirmarea e aici doar declanșatorul Etapei B; identitatea rămâne a lui D12 și a conflictului.)
StaffCore staffCore(const Topo& T) {
	std::vector<char> contested;
	StaffCore A = staffCoreImpl(T, nullptr, &contested);
	std::vector<char> gate(T.strokes.size(), 0);
	for (size_t i = 0; i < A.staves.size(); i++) {
		if (contested[i]) continue;
		const auto& St = A.staves[i];
		for (const auto& r : St.rows) for (int z : r) gate[z] = 1;
		for (int z : St.witnesses) gate[z] = 1;
	}
	for (const auto& s : T.strokes) {
		if (s.closed) continue;
		const std::vector<int> q = touchSeq(T, s);
		if (q.size() < 10 || q.size() % 5 != 0) continue;
		bool explained = false;
		for (int z : q) if (gate[z]) explained = true;
		if (!explained) return staffCoreImpl(T, &gate, nullptr);
	}
	return A;
}

// Geometria portativelor găsite în graf — DOAR pentru ieșire (u, v, S) și ORDINE; nicio decizie de identitate.
StaffGeom staffGeometry(const Topo& T, const StaffCore& SC, const std::vector<lines::LineP>& lines) {
	const auto& strokes = T.strokes;
	const auto& edges = T.g->edges;
	std::unordered_map<int, const lines::Line*> byId;
	for (const auto& L : lines) byId.emplace(L->id, L.get()); // (Map: ultimul id câștigă; id-urile sunt unice)
	auto ptsOf = [&](const std::vector<int>& zs) {
		std::vector<Pair> p;
		for (int z : zs) for (int e : strokes[z].edges) for (const auto& q : edges[e].points) p.push_back(q);
		return p;
	};
	double sx = 0, sy = 0;
	for (const auto& St : SC.staves) for (const auto& r : St.rows) {
		const auto p = ptsOf(r);
		if (p.size() < 2) continue;
		double mx = 0, my = 0;
		for (const auto& q : p) { mx += q[0]; my += q[1]; }
		mx /= p.size(); my /= p.size();
		double xx = 0, yy = 0, xy = 0;
		for (const auto& q : p) { const double dx = q[0] - mx, dy = q[1] - my; xx += dx * dx; yy += dy * dy; xy += (q[0] - mx) * (q[1] - my); }
		const double a2 = js::atan2(2 * xy, xx - yy);
		sx += p.size() * js::cos(a2); sy += p.size() * js::sin(a2);
	}
	// (convenția axei: d0 spre dreapta imaginii, θ în (−90°, 90°] — doar alegerea sensului de coordonate)
	StaffGeom G;
	double th = js::atan2(sy, sx) / 2;
	if (th <= -js::PI / 2) th += js::PI;
	G.th = th;
	G.d0 = {{js::cos(th), js::sin(th)}};
	G.n0 = {{-G.d0[1], G.d0[0]}};
	const auto d0 = G.d0, n0 = G.n0;
	// primitivele rândurilor: stăpâna celor mai multe muchii ale rândului, mai mult decât în rest, necuprinsă în alta
	std::vector<RowRef> rankOf(strokes.size());
	for (size_t k = 0; k < SC.staves.size(); k++) for (int j = 0; j < 5; j++) for (int z : SC.staves[k].rows[j]) rankOf[z] = RowRef{(int)k, j};
	struct RowKey { int id, staff, row; bool operator==(const RowKey& o) const { return id == o.id && staff == o.staff && row == o.row; } };
	struct RowKeyHash { size_t operator()(const RowKey& k) const { return std::hash<long long>()(((long long)k.id << 24) ^ ((long long)k.staff << 4) ^ k.row); } };
	js::OMap<RowKey, double, RowKeyHash> onRow;
	std::unordered_map<int, double> offRow;
	std::unordered_map<int, std::unordered_set<int>> edgesOfPrim;
	for (const auto& s : strokes) for (int e : s.edges) {
		const double L = js::orv(edges[e].length, 0);
		const RowRef R = rankOf[s.id];
		const auto& ids = edges[e].lineIds;
		if (ids.empty()) continue;
		for (int id : ids) edgesOfPrim[id].insert(e);
		if (R.staff < 0) { auto it = offRow.find(ids[0]); offRow[ids[0]] = (it == offRow.end() ? 0 : js::orv(it->second, 0)) + L; continue; }
		double& w = onRow.at(RowKey{ids[0], R.staff, R.row});
		w = js::orv(w, 0) + L;
	}
	struct Best { double w; int staff, row; };
	js::OMap<int, Best> best;
	for (const auto& kv : onRow.items) {
		const Best* b = best.get(kv.first.id);
		if (!b || kv.second > b->w) best.set(kv.first.id, Best{kv.second, kv.first.staff, kv.first.row});
	}
	std::vector<std::pair<int, Best>> cand;
	for (const auto& kv : best.items) { auto it = offRow.find(kv.first); const double off = it == offRow.end() ? 0 : js::orv(it->second, 0); if (kv.second.w > off) cand.push_back(kv); }
	js::OMap<int, RowRef> rowOf;
	for (const auto& c : cand) {
		const auto& E = edgesOfPrim[c.first];
		bool inside = false;
		for (const auto& c2 : cand) {
			if (c2.first == c.first || c2.second.staff != c.second.staff || c2.second.row != c.second.row) continue;
			const auto& E2 = edgesOfPrim[c2.first];
			if (!(E2.size() > E.size())) continue;
			bool all = true;
			for (int e : E) if (!E2.count(e)) { all = false; break; }
			if (all) { inside = true; break; }
		}
		if (!inside) rowOf.set(c.first, RowRef{c.second.staff, c.second.row});
	}
	for (size_t k = 0; k < SC.staves.size(); k++) {
		const auto& St = SC.staves[k];
		GStaff out;
		for (int j = 0; j < 5; j++) {
			const auto& r = St.rows[j];
			std::vector<Pair> p;
			for (const auto& q : ptsOf(r)) p.push_back(Pair{{q[0] * d0[0] + q[1] * d0[1], q[0] * n0[0] + q[1] * n0[1]}});
			double su = 0, sv = 0, suu = 0, suv = 0;
			for (const auto& q : p) { su += q[0]; sv += q[1]; suu += q[0] * q[0]; suv += q[0] * q[1]; }
			const double n = p.empty() ? 1 : (double)p.size(), den = n * suu - su * su, b = js::abs(den) > 1e-9 ? (n * suv - su * sv) / den : 0, a = (sv - b * su) / n;
			std::vector<int> ids;
			for (const auto& kv : rowOf.items) if (kv.second.staff == (int)k && kv.second.row == j) ids.push_back(kv.first);
			ids = sortedInts(ids);
			// (grosimea rândului: mediana grosimilor primitivelor lui, ponderată cu lungimea — doar pentru ieșire)
			std::vector<const lines::Line*> ps;
			for (int id : ids) { auto it = byId.find(id); if (it != byId.end() && it->second->thickness > 0) ps.push_back(it->second); }
			js::sortBy(ps, [](const lines::Line* P, const lines::Line* Q) { return P->thickness - Q->thickness; });
			double tot = 0;
			for (const auto* L : ps) tot = tot + js::orv(L->length, 0);
			double acc = 0, t = ps.empty() ? 0 : ps.back()->thickness;
			for (const auto* L : ps) { acc += js::orv(L->length, 0); if (acc >= tot / 2) { t = L->thickness; break; } }
			// (întinderea rândului: capetele măsurate ale primitivelor lui, altfel din trăsături)
			std::vector<double> us;
			if (!ps.empty()) { for (const auto* L : ps) { Pair e0, e1; if (endsOf(*L, e0, e1)) { us.push_back(e0[0] * d0[0] + e0[1] * d0[1]); us.push_back(e1[0] * d0[0] + e1[1] * d0[1]); } } }
			else for (const auto& q : p) us.push_back(q[0]);
			GRow R;
			R.a = a; R.b = b; R.u0 = js::minOf(us); R.u1 = js::maxOf(us); R.t = t; R.ids = ids; R.strokes = r;
			out.rows.push_back(std::move(R));
		}
		std::vector<double> u0s, u1s;
		for (const auto& R : out.rows) { u0s.push_back(R.u0); u1s.push_back(R.u1); }
		out.U0 = median(u0s); out.U1 = median(u1s);
		const double um = (out.U0 + out.U1) / 2;
		if (out.rows[0].a + out.rows[0].b * um > out.rows[4].a + out.rows[4].b * um) std::reverse(out.rows.begin(), out.rows.end()); // (rangurile în ordinea normalei)
		std::vector<double> gaps, ts, bs;
		for (int j = 1; j <= 4; j++) gaps.push_back((out.rows[j].a + out.rows[j].b * um) - (out.rows[j - 1].a + out.rows[j - 1].b * um));
		for (const auto& R : out.rows) { ts.push_back(R.t); bs.push_back(R.b); }
		out.S = median(gaps); out.thickness = median(ts); out.slope = median(bs);
		out.witnesses = St.witnesses;
		out.mid = out.rows[2].a + out.rows[2].b * um;
		G.staves.push_back(std::move(out));
	}
	js::sortBy(G.staves, [](const GStaff& A, const GStaff& B) { return A.mid - B.mid; });
	G.rowOfStroke.assign(strokes.size(), RowRef{});
	for (size_t k = 0; k < G.staves.size(); k++) for (int j = 0; j < (int)G.staves[k].rows.size(); j++) for (int z : G.staves[k].rows[j].strokes) G.rowOfStroke[z] = RowRef{(int)k, j};
	for (size_t k = 0; k < G.staves.size(); k++) for (int j = 0; j < (int)G.staves[k].rows.size(); j++) for (int id : G.staves[k].rows[j].ids) G.rowOf.set(id, RowRef{(int)k, j});
	return G;
}

} // namespace relations
