// IDSR · port C++17 · STRATUL 4 — (2f) cerneala NEEXPLICATĂ a straturilor de dedesubt: unde stă și ce rol are în verdict.
//
// §5 · invariantul: INCIDENȚA și ORDINEA, ca restul stratului. Un element acoperă măsurile dintre barele pe care Stratul 2
// i le dă (bara din stânga, cea din dreapta, cele traversate — ordinea u, fără nicio distanță). Un element BLOCHEAZĂ măsura
// evenimentului cu care e incident: tija pe al cărei capăt liber / corp stă (Stratul 3 dă locul contactului prin ordinea
// nodurilor pe trăsătura tijei), ori capul, tija sau grinda (prin tijele ei) pe care le atinge. Nicio mărime, nicio
// durată: rolul unui element nu depinde de cât de mare e. Pen Test: o grindă desenată strâmb, scurtă sau groasă e tot o
// trăsătură pe partea liberă a tijei. Strat: 4 (citește doar contractul serializat).
// §5 · (2f′, a3) PUNTEA: o trăsătură / masă neexplicată incidentă obiectelor de ritm (capete; tije, afară de cele pe care
// contactul ei e scutit) a CEL PUȚIN DOUĂ evenimente distincte blochează măsurile acelor evenimente. Invariantul:
// incidența și numărul de evenimente atinse (identitatea evenimentului = tija lui, ori capul fără tijă) — nicio mărime,
// nicio poziție. Pen Test: o linie trasă în grabă care leagă două note rămâne incidentă amândurora, oricât de strâmbă,
// scurtă sau groasă ar fi; un element care atinge un singur eveniment (punct, ciot de linie suplimentară, alterație lipită)
// nu e punte. Strat: 4.
//
// Rolurile (brain.hpp): explicat (clasificat prin incidență: contur-masă, contur-conex; trăsătura pe care Stratul 3 o
// numește linie-suplimentară — cerneală ne-ritmică, prin poziție și incidență; pintenul tijei, clasa `pinten` a Stratului 3:
// urma scheletului la vârful liber, nu mai lungă decât lățimea peniței), neexplicat, blochează, scutit
// (singurele contacte de blocare sunt capete libere ale unor tije numite de grindă-ambiguă — scutirea e pe TIJĂ, fiindcă
// semnalul numește trăsătura de portativ, nu trăsătura neclasificată).
// §5 · (Valul 1) cerneala unei IPOTEZE de ritm (steag-ambiguu / punct-ambiguu: semnalul o numește, element cu element) e
// modelată ca variabilă în măsura evenimentului ei: rolul „scutit”, cu variabila (var) și rolul ei FĂRĂ ipoteză
// (baseRole — exact cel de mai sus). După ecuație (solve.cpp, 5a) rolul se hotărăște din valoarea variabilei în soluțiile
// măsurii: toate o citesc → explicat; niciuna → rolul fără ipoteză; ambele → rămâne scutit; nicio soluție → rolul fără
// ipoteză. În celelalte măsuri pe care le acoperă, elementul are rolul fără ipoteză. Invariantul: incidența semnalului
// cu elementul și cu tija (nicio mărime). Strat: 4.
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
	// (a3) evenimentul fiecărei tije / fiecărui cap
	std::map<int, int> eventOfStem, eventOfHead;
	for (const auto& e : o.events) { if (e.stem >= 0) eventOfStem[e.stem] = e.id; for (int h : e.heads) eventOfHead[h] = e.id; }
	// măsurile fiecărui portativ, cu barele lor (−1 / −2: marginea de început / de sfârșit)
	constexpr int START = -1, END = -2;
	// (Valul 1) elementul → variabila ipotezei care îl numește
	std::map<size_t, int> hypVar;
	for (const auto& v : o.vars) if (v.kind == "steag-ambiguu" || v.kind == "punct-ambiguu") for (int i : in.signals[(size_t)v.signal].items) hypVar[(size_t)i] = v.id;

	for (size_t ui = 0; ui < in.unexplained.size(); ui++) {
		const IUnexplained& u = in.unexplained[ui];
		UItem it;
		it.source = u.source; it.id = u.id; it.kind = u.kind; it.cls = u.cls; it.contacts = u.contacts;
		it.heads = u.heads; it.stems = u.stems; it.beams = u.beams;
		const bool explained = (u.source == U_RESIDUAL && u.cls == "contur-masă") || (u.source == U_DISAGREE && u.cls == "contur-conex")
			|| (u.source == U_STROKE && (u.cls == "linie-suplimentară" || u.cls == "pinten"))
			|| ((u.source == U_STROKE || u.source == U_MASS) && (u.cls == "pauză-de-măsură" || u.cls == "pauză" || u.cls == "legătură" || u.cls == "alterație" || u.cls == "preambul" || u.cls == "neritmic" || u.cls == "cap-de-acord" || u.cls == "steag" || u.cls == "punct")); // (engine2) „steag” / „punct”: cerneala unui steag / punct FAPT, citită în durata tijei lui // (engine2) „cap-de-acord”: un cap în plus pe corpul tijei, spre capetele ei — aceeași durată, nicio ritmică nouă // (pauza de măsură · pauza) cerneala simbolului citit ca pauză; (engine2) arcul de legato / legătură de prelungire: o curbă subțire, nicio durată; (engine2) „neritmic”: cerneala din afara sloturilor ritmice ale capetelor și tijelor
		std::set<int> blocks, bridge;
		bool exempt = false;
		const auto byStem = [&](int s) { auto f = measureOfStem.find(s); if (f != measureOfStem.end()) blocks.insert(f->second); };
		if (!explained) {
			if (u.source == U_STROKE || u.source == U_MASS) {
				for (const auto& c : u.contacts) {
					if (c.second == AT_HEAD) continue;
					if (c.second == AT_FREE && p2b.count(c.first)) { exempt = true; if (std::find(it.exempt.begin(), it.exempt.end(), c.first) == it.exempt.end()) it.exempt.push_back(c.first); continue; }
					byStem(c.first);
				}
				// (a3) puntea: evenimentele distincte atinse (capetele; tijele, afară de cele cu contactul scutit)
				std::set<int> evs;
				for (int h : u.heads) { auto f = eventOfHead.find(h); if (f != eventOfHead.end()) evs.insert(f->second); }
				for (int t : u.stems) {
					if (std::find(it.exempt.begin(), it.exempt.end(), t) != it.exempt.end()) continue;
					auto f = eventOfStem.find(t); if (f != eventOfStem.end()) evs.insert(f->second);
				}
				if (evs.size() >= 2) for (int e : evs) if (o.events[e].measure >= 0) bridge.insert(o.events[e].measure);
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
		const int base = explained ? R_EXPLAINED : (exempt && blocks.empty() && bridge.empty()) ? R_EXEMPT : R_UNEXPLAINED;
		std::set<int> all = cover;
		all.insert(blocks.begin(), blocks.end());
		all.insert(bridge.begin(), bridge.end());
		// (Valul 1) măsurile variabilei ipotezei (măsura evenimentului ei): acolo elementul e modelat ca variabilă
		std::set<int> hyp;
		if (const auto hv = hypVar.find(ui); hv != hypVar.end()) {
			it.var = hv->second;
			for (int m : o.vars[(size_t)hv->second].measures) hyp.insert(m);
			all.insert(hyp.begin(), hyp.end());
		}
		if (all.empty()) { it.role = base; it.baseRole = base; o.unexplained.push_back(it); continue; }
		for (int m : all) {
			UItem x = it;
			x.baseRole = blocks.count(m) || bridge.count(m) ? R_BLOCKS : base;
			x.baseA2 = blocks.count(m) > 0;
			x.baseA3 = !x.baseA2 && bridge.count(m) > 0;
			if (hyp.count(m)) { x.role = R_EXEMPT; o.measures[m].unexplained.push_back(std::move(x)); continue; }
			x.role = x.baseRole;
			if (x.baseA2) o.measures[m].blockA2 = true;
			else if (x.baseA3) o.measures[m].blockA3 = true;
			o.measures[m].unexplained.push_back(std::move(x));
		}
	}
}

} // namespace detail

} // namespace brain
