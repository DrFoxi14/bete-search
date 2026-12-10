// IDSR · port C++17 · STRATUL 4 — (2f) cerneala NEEXPLICATĂ a straturilor de dedesubt: unde stă și ce rol are în verdict.
//
// §5 · invariantul: INCIDENȚA și ORDINEA, ca restul stratului. Un element acoperă măsurile dintre barele pe care Stratul 2
// i le dă (bara din stânga, cea din dreapta, cele traversate — ordinea u, fără nicio distanță). Un element BLOCHEAZĂ măsura
// evenimentului cu care e incident: tija pe al cărei capăt liber / corp stă (Stratul 3 dă locul contactului prin ordinea
// nodurilor pe trăsătura tijei), ori capul, tija sau grinda (prin tijele ei) pe care le atinge. Nicio mărime, nicio
// durată: rolul unui element nu depinde de cât de mare e. Pen Test: o grindă desenată strâmb, scurtă sau groasă e tot o
// trăsătură pe partea liberă a tijei. Strat: 4 (citește doar contractul serializat).
//
// Rolurile (brain.hpp): explicat (clasificat prin incidență: contur-masă, contur-conex; trăsătura pe care Stratul 3 o
// numește linie-suplimentară — cerneală ne-ritmică, prin poziție și incidență), neexplicat, blochează, scutit
// (singurele contacte de blocare sunt capete libere ale unor tije numite de grindă-ambiguă — scutirea e pe TIJĂ, fiindcă
// semnalul numește trăsătura de portativ, nu trăsătura neclasificată).
#include <algorithm>
#include <map>
#include <set>

#include "brain.hpp"

namespace brain {

namespace detail {

void attachUnexplained(const In& in, Out& o) {
	// tija / capul → măsura evenimentului lor; grinda → tijele ei; tijele numite de grindă-ambiguă
	std::map<int, int> measureOfStem, measureOfHead;
	for (const auto& e : o.events) {
		if (e.measure < 0) continue;
		if (e.stem >= 0) measureOfStem[e.stem] = e.measure;
		for (int h : e.heads) measureOfHead[h] = e.measure;
	}
	std::map<int, std::vector<int>> stemsOfBeam;
	for (const auto& s : in.stems) for (int b : s.beams) stemsOfBeam[b].push_back(s.id);
	std::set<int> p2b;
	for (const auto& sg : in.signals) if (sg.kind == "grindă-ambiguă") p2b.insert(sg.stems.begin(), sg.stems.end());
	// măsurile fiecărui portativ, cu barele lor (−1 / −2: marginea de început / de sfârșit)
	constexpr int START = -1, END = -2;

	for (const auto& u : in.unexplained) {
		UItem it;
		it.source = u.source; it.id = u.id; it.kind = u.kind; it.cls = u.cls; it.contacts = u.contacts;
		it.heads = u.heads; it.stems = u.stems; it.beams = u.beams;
		const bool explained = (u.source == U_RESIDUAL && u.cls == "contur-masă") || (u.source == U_DISAGREE && u.cls == "contur-conex")
			|| (u.source == U_STROKE && u.cls == "linie-suplimentară");
		std::set<int> blocks;
		bool exempt = false;
		const auto byStem = [&](int s) { auto f = measureOfStem.find(s); if (f != measureOfStem.end()) blocks.insert(f->second); };
		if (!explained) {
			if (u.source == U_STROKE || u.source == U_MASS) {
				for (const auto& c : u.contacts) {
					if (c.second == AT_HEAD) continue;
					if (c.second == AT_FREE && p2b.count(c.first)) { exempt = true; if (std::find(it.exempt.begin(), it.exempt.end(), c.first) == it.exempt.end()) it.exempt.push_back(c.first); continue; }
					byStem(c.first);
				}
			} else {
				for (int h : u.heads) { auto f = measureOfHead.find(h); if (f != measureOfHead.end()) blocks.insert(f->second); }
				for (int s : u.stems) byStem(s);
				for (int b : u.beams) { auto f = stemsOfBeam.find(b); if (f != stemsOfBeam.end()) for (int s : f->second) byStem(s); }
			}
		}
		std::sort(it.exempt.begin(), it.exempt.end());
		// măsurile acoperite (contextul Stratului 2): ambele bare ale măsurii sunt printre barele elementului
		std::set<int> cover;
		for (const auto& mm : u.measures) {
			std::set<int> S(mm.crosses.begin(), mm.crosses.end());
			S.insert(mm.left < 0 ? START : mm.left);
			S.insert(mm.right < 0 ? END : mm.right);
			for (const auto& m : o.measures) {
				if (m.staff != mm.staff) continue;
				if (S.count(m.barL < 0 ? START : m.barL) && S.count(m.barR < 0 ? END : m.barR)) cover.insert(m.id);
			}
		}
		const int base = explained ? R_EXPLAINED : (exempt && blocks.empty()) ? R_EXEMPT : R_UNEXPLAINED;
		std::set<int> all = cover;
		all.insert(blocks.begin(), blocks.end());
		if (all.empty()) { it.role = base; o.unexplained.push_back(it); continue; }
		for (int m : all) {
			UItem x = it;
			x.role = blocks.count(m) ? R_BLOCKS : base;
			o.measures[m].unexplained.push_back(std::move(x));
		}
	}
}

} // namespace detail

} // namespace brain
