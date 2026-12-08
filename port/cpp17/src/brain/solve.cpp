// IDSR · port C++17 · STRATUL 4 — ecuația obișnuită pe fiecare măsură, metrul și verdictele.
//
// §5 · invariantul: suma exactă a duratelor nominale ale evenimentelor unei măsuri (aritmetică pe Rat, fără rotunjire)
// față de durata măsurii T. Pen Test: nu depinde de nicio mărime desenată — doar de ce evenimente sunt în măsură și de
// citirea lor (umplere, grinzi). Strat: 4.
//
// Verdictele (o măsură are exact unul):
//   dovedit             metrul e dat în cerere și Σ = T, cu o singură citire posibilă;
//   consistent          Σ = T, dar T e dedus chiar din măsuri (D-L2 a): „dovedit” ar fi circular;
//   parțială            interval deschis (marginea portativului) cu Σ < T: anacruză sau măsură continuată — nu e
//                       contradicție; se dă lipsa exactă;
//   contradicție        interval închis cu Σ ≠ T, sau deschis cu Σ > T: se dă lipsa / excesul EXACT; nu se inventează
//                       nicio pauză, niciun punct, nicio bară;
//   nedeterminat        T necunoscut (lipsește din cerere și nu se poate deduce): se dă totalul;
//   necitit             cel puțin un eveniment nu are o singură citire din faptele nucleului (vezi Event::why): nu se
//                       judecă ecuația; se dau evenimentele necitite și suma celorlalte;
//   gol                 interval închis fără niciun eveniment: bară compusă din două trăsături SAU măsură al cărei
//                       conținut nu apare în nucleu (pauză, notă întreagă, note nerecunoscute dedesubt) — ambele rămân
//                       deschise (distanța dintre bare nu se citește);
//   depășire-aritmetică o valoare exactă nu încape în 64 de biți: explicit, nicio aproximare.
#include <algorithm>
#include <map>
#include <set>
#include <string>

#include "brain.hpp"

namespace brain {

namespace {

bool closedM(const Measure& m) { return m.barL >= 0 && m.barR >= 0; }

// metrul dedus din consistență (D-L2 a): toate măsurile ÎNCHISE cu total citit (cel puțin două) au același total.
// Fără vot majoritar: o singură măsură diferită face metrul necunoscut, iar totalurile distincte se dau explicit.
Meter inferMeter(const Out& o) {
	Meter M;
	M.source = "necunoscut";
	std::vector<std::pair<Rat, std::vector<int>>> totals;
	int n = 0;
	for (const auto& m : o.measures) {
		if (!closedM(m) || !m.hasTotal) continue;
		n++;
		auto it = std::find_if(totals.begin(), totals.end(), [&](const std::pair<Rat, std::vector<int>>& t) { return t.first == m.total; });
		if (it == totals.end()) totals.push_back({m.total, {m.id}}); else it->second.push_back(m.id);
	}
	std::sort(totals.begin(), totals.end(), [](const std::pair<Rat, std::vector<int>>& a, const std::pair<Rat, std::vector<int>>& b) { return a.first < b.first; });
	M.totals = totals;
	if (n < 2) { M.reason = "prea-puține-măsuri-închise"; return M; }
	if (totals.size() > 1) { M.reason = "metru-inconsistent"; return M; }
	M.known = true;
	M.T = totals[0].first;
	M.source = "consistență";
	M.witnesses = totals[0].second;
	M.totals.clear();
	return M;
}

} // namespace

Out run(const In& in, const Meter& meter) {
	Out o;
	detail::buildMeasures(in, o);

	// 1. totalul fiecărei măsuri (sau de ce nu există)
	for (auto& m : o.measures) {
		if (m.events.empty()) { m.verdict = "gol"; continue; }
		bool overflow = false;
		for (int id : m.events) {
			const Event& e = o.events[id];
			if (e.readable) continue;
			m.unread.push_back(id);
			if (std::find(e.why.begin(), e.why.end(), "depășire-aritmetică") != e.why.end()) overflow = true;
		}
		try {
			RatSum sum; // (exactă și independentă de ordinea termenilor: vezi rat.hpp)
			for (int id : m.events) if (o.events[id].readable) sum.add(o.events[id].dur);
			if (m.unread.empty()) { m.total = sum.value(); m.hasTotal = true; m.readings = BigNat(1); }
			else m.sumReadable = sum.value();
		} catch (const Overflow& x) { overflow = true; m.overflow = x.what(); m.hasTotal = false; }
		if (overflow) { m.verdict = "depășire-aritmetică"; if (m.overflow.empty()) m.overflow = "o durată nominală nu încape în 64 de biți"; continue; }
		if (!m.unread.empty()) m.verdict = "necitit";
	}

	// 2. metrul: din cerere, altfel din consistență
	o.meter = meter.known ? meter : inferMeter(o);
	const Meter& M = o.meter;

	// 3. verdictele pe ecuație
	for (auto& m : o.measures) {
		if (!m.hasTotal) continue;
		if (!M.known) { m.verdict = "nedeterminat"; continue; }
		const int c = cmp(m.total, M.T);
		m.hasSolutions = true;
		if (c == 0) { m.verdict = M.source == "cerere" ? "dovedit" : "consistent"; m.solutions = BigNat(1); continue; }
		if (c < 0) {
			m.gapKind = "lipsă"; m.gap = M.T - m.total;
			if (closedM(m)) { m.verdict = "contradicție"; m.solutions = BigNat(0); }
			else { m.verdict = "parțială"; m.solutions = BigNat(1); } // (deschis: ecuația e Σ ≤ T)
			continue;
		}
		m.verdict = "contradicție"; m.gapKind = "exces"; m.gap = m.total - M.T; m.solutions = BigNat(0);
		// D-L5: un exces cu tije în ambele sensuri poate veni dintr-o scriere pe mai multe voci (în afara v1). Un deficit
		// nu: fiecare voce e o submulțime a evenimentelor, deci suma ei ≤ Σ < T.
		bool up = false, down = false;
		for (int id : m.events) { up = up || o.events[id].dir == 1; down = down || o.events[id].dir == 2; }
		if (up && down) m.signals.push_back(jobj({{"kind", jstr("posibil-polifonie")}, {"note", jstr("exces cu tije în ambele sensuri: o scriere pe mai multe voci (în afara modelului monofonic v1) l-ar putea explica")}}));
	}

	// 4. portativele aceluiași sistem, între aceleași două bare (bare comune, cerneală): totaluri egale. Nu depinde de metru.
	std::map<std::pair<int, int>, std::vector<int>> cols;
	for (const auto& m : o.measures) if (closedM(m) && m.hasTotal) cols[{m.barL, m.barR}].push_back(m.id);
	for (const auto& kv : cols) {
		const auto& ids = kv.second;
		std::set<std::pair<int64_t, int64_t>> ts;
		std::set<int> staves;
		for (int id : ids) { ts.insert({o.measures[id].total.num(), o.measures[id].total.den()}); staves.insert(o.measures[id].staff); }
		if (ts.size() < 2 || staves.size() < 2) continue;
		std::vector<JV> tv;
		for (int id : ids) tv.push_back(jstr(o.measures[id].total.str()));
		for (int id : ids) o.measures[id].signals.push_back(jobj({{"kind", jstr("portative-nealiniate")}, {"measures", jints(ids)}, {"totals", jarr(tv)}, {"note", jstr("aceleași bare comune, totaluri diferite pe portative")}}));
	}
	return o;
}

} // namespace brain
