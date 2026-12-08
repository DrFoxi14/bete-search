// IDSR · port C++17 · STRATUL 4 — evenimentele și măsurile, direct din G (contractul nucleului).
//
// §5 · invariantul: INCIDENȚA (o bară e a portativului dacă îl taie; un cap e al tijei dacă se ating; o grindă e a tijei
// dacă se ating) și ORDINEA RELATIVĂ de-a lungul portativului (u: care bară vine înaintea cărei note). Pen Test: o bară
// trasă strâmb, scurtă sau înclinată tot separă notele de o parte și de alta; distanța dintre ele nu contează și nu se
// citește. `u` apare doar în comparații (<, ==), niciodată în aritmetică; S, grosimi, unghiuri — deloc. Strat: 4 (citește
// doar contractul serializat al Stratului 3).
#include <algorithm>
#include <map>
#include <set>
#include <string>

#include "brain.hpp"

namespace brain {

namespace detail {

namespace {

void addWhy(Event& e, const std::string& w) { if (std::find(e.why.begin(), e.why.end(), w) == e.why.end()) e.why.push_back(w); }

// evenimentul unei tije: capetele ei, durata nominală exactă dacă faptele dau o singură citire
Event stemEvent(const IStem& s, const std::map<int, const IHead*>& headById) {
	Event e;
	e.stem = s.id; e.heads = s.heads; e.staff = s.staff; e.u = s.u; e.dir = s.dir; e.beamCount = s.beamCount;
	if (s.heads.empty()) addWhy(e, "tijă-fără-cap");
	int nHollow = 0;
	for (int hid : s.heads) {
		const IHead& h = *headById.at(hid);
		if (h.staff != s.staff) addWhy(e, "eveniment-între-portative");
		if (h.stems.size() > 1) addWhy(e, "cap-pe-mai-multe-tije"); // (polifonie: în afara modelului monofonic v1)
		if (h.altFill) addWhy(e, "umplere-ambiguă");                 // (D5: variabilă în Checkpoint B)
		if (h.hollow && s.beamCount > 0) addWhy(e, "contradicție-umplere"); // (D-L4: variabilă în Checkpoint B)
		if (h.hollow) nHollow++;
	}
	if (!s.altBeamCounts.empty()) addWhy(e, "grindă-ambiguă"); // (P2b: variabilă în Checkpoint B)
	e.fill = s.heads.empty() ? "" : nHollow == (int)s.heads.size() ? "gol" : nHollow == 0 ? "plin" : "mixt";
	if (!e.why.empty()) return e;
	// durata nominală: cap gol = 2 pătrimi; cap plin = 2^−k pătrimi (k = grinzile tijei). Toate capetele unui acord
	// trebuie să dea aceeași durată (au aceeași tijă); altfel acordul se contrazice.
	try {
		std::set<std::pair<int64_t, int64_t>> seen;
		for (int hid : s.heads) {
			const Rat d = headById.at(hid)->hollow ? Rat(2) : Rat::pow2neg(s.beamCount);
			if (seen.insert({d.num(), d.den()}).second && seen.size() == 1) e.dur = d;
		}
		if (seen.size() > 1) { addWhy(e, "acord-contradictoriu"); return e; }
	} catch (const Overflow&) { addWhy(e, "depășire-aritmetică"); return e; }
	e.readable = true;
	return e;
}

JV s3Signal(const ISignal& sg) {
	return jobj({{"kind", jstr(sg.kind)}, {"stems", jints(sg.stems)}, {"heads", jints(sg.heads)}, {"source", jstr("Stratul 3")}});
}

} // namespace

void buildMeasures(const In& in, Out& o) {
	std::map<int, const IHead*> headById;
	for (const auto& h : in.heads) headById[h.id] = &h;
	std::vector<const IStem*> stems;
	for (const auto& s : in.stems) stems.push_back(&s);
	std::sort(stems.begin(), stems.end(), [](const IStem* a, const IStem* b) { return a->id < b->id; });
	std::vector<const IHead*> heads;
	for (const auto& h : in.heads) heads.push_back(&h);
	std::sort(heads.begin(), heads.end(), [](const IHead* a, const IHead* b) { return a->id < b->id; });

	// 1. evenimentele: o tijă cu capetele ei; un cap fără tijă e un eveniment fără citire (ex. notă întreagă — clasă pe
	//    care nucleul nu o dă încă; nu i se ghicește durata)
	std::map<int, int> eventOfStem, eventOfHead;
	for (const IStem* s : stems) {
		Event e = stemEvent(*s, headById);
		e.id = (int)o.events.size();
		eventOfStem[s->id] = e.id;
		for (int h : s->heads) if (!eventOfHead.count(h)) eventOfHead[h] = e.id;
		o.events.push_back(std::move(e));
	}
	for (const IHead* h : heads) {
		if (!h->stems.empty()) continue;
		Event e;
		e.id = (int)o.events.size(); e.heads = {h->id}; e.staff = h->staff; e.u = h->u; e.fill = h->hollow ? "gol" : "plin";
		addWhy(e, "cap-fără-tijă");
		eventOfHead[h->id] = e.id;
		o.signals.push_back(jobj({{"kind", jstr("cap-fără-tijă")}, {"heads", jints({h->id})}, {"note", jstr("capul nu e incident niciunei tije: durata lui nu se citește din nucleu (nu se ghicește)")}}));
		o.events.push_back(std::move(e));
	}

	// 2. măsurile fiecărui portativ: intervalele dintre barele incidente, în ordinea lui u
	std::vector<int> staves = in.staves;
	std::sort(staves.begin(), staves.end());
	for (int s : staves) {
		std::vector<std::pair<double, int>> bars; // (u pe portativ, id)
		std::vector<int> unplaced;
		for (const auto& b : in.bars) {
			if (std::find(b.staves.begin(), b.staves.end(), s) == b.staves.end()) continue;
			if (std::find(b.uNull.begin(), b.uNull.end(), s) != b.uNull.end()) { unplaced.push_back(b.id); continue; }
			for (const auto& kv : b.u) if (kv.first == s) bars.emplace_back(kv.second, b.id);
		}
		std::vector<int> evs;
		for (const auto& e : o.events) if (e.staff == s) evs.push_back(e.id);
		if (!unplaced.empty()) { // o bară fără poziție pe portativ: intervalele nu se pot delimita (nu se ghicește unde e)
			std::sort(unplaced.begin(), unplaced.end());
			o.signals.push_back(jobj({{"kind", jstr("portativ-nedelimitat")}, {"staff", jnum(s)}, {"bars", jints(unplaced)}, {"note", jstr("bara n-are poziție pe portativ: măsurile lui nu se pot delimita")}}));
			continue;
		}
		std::sort(bars.begin(), bars.end());
		const int n = (int)bars.size();
		// intervalul unui punct: câte bare sunt strict înaintea lui; pe o bară (u egal) = nedecis
		const auto slot = [&](double u, bool& onBar) {
			int k = 0;
			for (const auto& b : bars) { if (b.first < u) k++; else if (b.first == u) onBar = true; }
			return k;
		};
		std::vector<std::vector<int>> inSlot(n + 1);
		for (int id : evs) {
			Event& e = o.events[id];
			bool onBar = false;
			const int k = slot(e.u, onBar);
			for (int h : e.heads) { bool ob = false; if (slot(headById.at(h)->u, ob) != k || ob) onBar = true; }
			if (onBar) { addWhy(e, "eveniment-pe-bară"); e.readable = false; }
			inSlot[k].push_back(id);
		}
		int index = 0;
		for (int k = 0; k <= n; k++) {
			const bool closed = k > 0 && k < n;
			if (inSlot[k].empty() && !closed) continue; // (marginea portativului fără nimic: nu e măsură)
			Measure m;
			m.id = (int)o.measures.size(); m.staff = s; m.index = index++;
			m.barL = k > 0 ? bars[k - 1].second : -1;
			m.barR = k < n ? bars[k].second : -1;
			m.events = inSlot[k];
			std::sort(m.events.begin(), m.events.end(), [&](int a, int b) { const Event &x = o.events[a], &y = o.events[b]; return x.u < y.u || (x.u == y.u && a < b); });
			for (size_t i = 1; i < m.events.size(); i++)
				if (o.events[m.events[i - 1]].u == o.events[m.events[i]].u)
					m.signals.push_back(jobj({{"kind", jstr("ordine-egală")}, {"events", jints({m.events[i - 1], m.events[i]})}, {"note", jstr("aceeași poziție de-a lungul portativului: ordinea lor nu e dată de cerneală")}}));
			for (int id : m.events) o.events[id].measure = m.id;
			o.measures.push_back(std::move(m));
		}
	}

	// 3. grupele de grinzi: într-o singură măsură și consecutive (monofonic, v1) — altfel se semnalează (nu se mută nimic)
	for (const auto& g : in.beamGroups) {
		std::vector<int> evs;
		std::set<int> ms;
		for (int sid : g) { const int e = eventOfStem.at(sid); evs.push_back(e); ms.insert(o.events[e].measure); }
		if (ms.size() > 1 || ms.count(-1)) {
			std::vector<int> mv;
			for (int m : ms) if (m >= 0) mv.push_back(m);
			for (int m : mv) o.measures[m].signals.push_back(jobj({{"kind", jstr("grupă-peste-măsuri")}, {"stems", jints(g)}, {"measures", jints(mv)}}));
			continue;
		}
		Measure& m = o.measures[*ms.begin()];
		std::vector<int> pos;
		for (int e : evs) pos.push_back((int)(std::find(m.events.begin(), m.events.end(), e) - m.events.begin()));
		std::sort(pos.begin(), pos.end());
		std::vector<int> between;
		for (int p = pos.front(); p <= pos.back(); p++) if (std::find(evs.begin(), evs.end(), m.events[p]) == evs.end()) between.push_back(m.events[p]);
		if (!between.empty()) m.signals.push_back(jobj({{"kind", jstr("grupă-necontiguă")}, {"stems", jints(g)}, {"between", jints(between)}, {"note", jstr("alte evenimente stau între tijele grupei (polifonie sau eroare de legătură)")}}));
	}

	// 4. semnalele Stratului 3, pe măsurile evenimentelor pe care le numesc (doar pentru urmărire; în Checkpoint A
	//    evenimentele cu alternative sunt necitite, nu alese)
	for (const auto& sg : in.signals) {
		std::set<int> ms;
		for (int sid : sg.stems) { auto it = eventOfStem.find(sid); if (it != eventOfStem.end()) ms.insert(o.events[it->second].measure); }
		for (int hid : sg.heads) { auto it = eventOfHead.find(hid); if (it != eventOfHead.end()) ms.insert(o.events[it->second].measure); }
		for (int m : ms) if (m >= 0) o.measures[m].signals.push_back(s3Signal(sg));
	}
}

} // namespace detail

} // namespace brain
