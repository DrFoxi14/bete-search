/* IDSR · Stratul 4 · graful de timp al unei măsuri: singurul model de simultaneitate (o voce, acorduri pe tije separate, voci
   care se bifurcă și se reunesc, pauze comune). Nodurile sunt momentele din [0, T], muchiile sunt evenimentele (de la t(e) la
   t(e) + d). O citire e validă dacă fiecare eveniment stă pe un lanț complet 0 → … → T: începe la 0 ori acolo unde se termină
   altul, se termină la T ori acolo unde începe altul. Evenimentele se citesc pe coloane, în ordinea portativului: coloana e un
   moment, coloanele au momente strict crescătoare. De aici momentele ies unic din durate: coloana următoare începe la cel mai
   apropiat capăt încă necontinuat (mai târziu ar lăsa un gol, mai devreme n-ar avea predecesor). Nedeterminată rămâne doar
   apartenența la coloană: notele suprapuse pe portativ sunt același moment (fapt), cele alăturate (secunda decalată, tija în
   sus lângă tija în jos) pot fi, iar pauza sună cu oricare coloană vecină. Notele aceleiași grinzi nu sunt niciodată același
   moment, iar cea următoare începe unde se termină cea dinainte (ori o pauză de sub grindă). O pauză stă pe un lanț cu o notă.
   Costul structurii: câte voci în plus trebuie să ducă notele (fluxul minim prin graf, notele egale ale unei coloane fiind un
   acord; fiecare costă FORK) și cât sunt de decalate capetele unei coloane. */
#include "brain.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <functional>

namespace brain {

namespace detail {

namespace {
constexpr double EPS = 1e-6, SAME = 0.7; // în S: până la SAME semnele se suprapun (decalajul se plătește de aici încolo)
constexpr int SHARED = 3;                // cel mult atâtea voci pornesc împreună dintr-un semn, la începutul măsurii
constexpr double SYNC = 0.5;              // intrarea unei voci în afara grilei metrului
constexpr int64_t GRID = TICK / 2; // jumătatea de timp
constexpr int BACK = 3;                  // coloanele încă deschise
}

TimeFacts::TimeFacts(const In& in) : in(&in) {
	for (const auto& h : in.heads) head[h.id] = &h;
	for (size_t i = 0; i < in.signals.size(); i++) if (in.signals[i].kind == "aliniate") for (int s : in.signals[i].stems) col[s] = (int)i;
	for (const auto& g : in.signals) if (g.kind == "fără-ordine" && g.stems.size() == 2) near[{std::min(g.stems[0], g.stems[1]), std::max(g.stems[0], g.stems[1])}] = 0;
	for (auto& p : near) { // (decalajul: distanța dintre cele mai apropiate capete ale perechii)
		const IStem *a = nullptr, *b = nullptr;
		for (const auto& t : in.stems) { if (t.id == p.first.first) a = &t; if (t.id == p.first.second) b = &t; }
		double d = 1e9;
		if (a && b) for (int x : a->heads) for (int y : b->heads) d = std::min(d, std::fabs(head.at(x)->u - head.at(y)->u));
		p.second = offset(d);
	}
	const std::function<int(int)> root = [&](int x) { const auto f = beam.find(x); return f == beam.end() || f->second == x ? x : root(f->second); };
	std::map<int, int> first; // grinda → prima ei tijă
	for (const auto& t : in.stems) for (int b : t.beams) { const auto f = first.emplace(b, t.id); if (!f.second) { const int a = root(t.id), c = root(f.first->second); if (a != c) beam[a] = c; } }
	for (const auto& t : in.stems) if (!t.beams.empty()) { const int r = root(t.id); beam[t.id] = r; }
}

double TimeFacts::offset(double d) { return d > 1e8 ? 0 : std::max(0.0, d - SAME); }

// relațiile fixe ale perechilor, o singură dată pe măsură: grinda comună, coloana (< 0 nu, 0 fapt, > 0 energia decalajului),
// secunda și treapta comună a capetelor
TimeGraph::TimeGraph(const TimeFacts& F, std::vector<TimeNode> v, bool mirror) : n(std::move(v)) {
	const size_t N = n.size();
	for (TimeNode& x : n) { // (locul unei note e al capetelor ei; tija stă de o parte ori de alta, după sens)
		double sum = 0, k = 0;
		for (int h : x.heads) if (const auto f = F.head.find(h); f != F.head.end()) { sum += f->second->u; k++; }
		if (k) x.u = sum / k;
	}
	for (size_t i = 0; i < N; i++) ord.push_back(i);
	std::stable_sort(ord.begin(), ord.end(), [&](size_t a, size_t b) { return n[a].part != n[b].part ? n[a].part < n[b].part : mirror ? n[a].u > n[b].u : n[a].u < n[b].u; });
	rel.assign(N * N, Rel());
	// tupletul fiecărui semn (după tija lui, altfel după locul lui) și primul semn al fiecărui tuplet
	std::map<int, int> staff, seen;
	for (const TimeNode& x : n) for (int h : x.heads) if (const auto f = F.head.find(h); f != F.head.end()) staff.emplace(x.part, f->second->staff);
	tup.assign(N, -1); lead.assign(N, 0);
	for (size_t i : ord) {
		const TimeNode& x = n[i];
		for (size_t t = 0; t < F.in->tuplets.size(); t++) if (const auto& l = F.in->tuplets[t].stems; x.stem >= 0 && std::find(l.begin(), l.end(), x.stem) != l.end()) tup[i] = (int)t;
		if (tup[i] < 0 && staff.count(x.part)) tup[i] = F.in->tupletAt(staff[x.part], x.u);
		if (tup[i] >= 0) lead[i] = seen.emplace(tup[i], 1).second;
	}
	for (const TimeNode& x : n) { const auto f = F.beam.find(x.stem); grp.push_back(x.stem < 0 || f == F.beam.end() ? -1 : f->second); }
	for (size_t a = 0; a < N; a++) for (size_t b = 0; b < N; b++) if (a != b) {
		Rel& r = rel[a * N + b];
		const TimeNode &x = n[a], &y = n[b];
		if (x.part != y.part) continue; // (două bucăți ale aceleiași măsuri, scrise în locuri diferite: una după alta)
		if (!x.note || !y.note) { r.col = EPS + TimeFacts::offset(std::fabs(x.u - y.u)); r.loose = r.col <= FORK; continue; } // (pauza stă în dreptul momentului ei, cât de decalată a scris-o mâna)
		const auto p = F.beam.find(x.stem), q = F.beam.find(y.stem);
		r.tied = x.stem >= 0 && y.stem >= 0 && p != F.beam.end() && q != F.beam.end() && p->second == q->second;
		if (r.tied) continue;
		const auto c = F.col.find(x.stem), d = F.col.find(y.stem);
		const auto e = F.near.find({std::min(x.stem, y.stem), std::max(x.stem, y.stem)});
		if (x.stem >= 0 && y.stem >= 0 && c != F.col.end() && d != F.col.end() && c->second == d->second) r.col = 0;
		else if (e != F.near.end()) r.col = e->second; // (capete suprapuse: același moment)
		for (int h : x.heads) for (int k : y.heads) {
			const auto f = F.head.find(h), g = F.head.find(k);
			const bool pos = f != F.head.end() && g != F.head.end() && f->second->hasPos && g->second->hasPos;
			const double dp = pos ? std::fabs(f->second->pos - g->second->pos) : 0;
			r.twice = r.twice || !pos || dp < 0.5;
			r.second = r.second || (pos && dp <= 0.5);
		}
		// sensul tijei e vocea: două tije opuse pot fi oricând două voci ale aceluiași moment, cât de decalate le-a scris mâna
		// (energia decalajului); pe același sens ar fi aceeași voce, iar capetele care nu se ating n-au de ce să stea decalate
		double du = std::fabs(x.u - y.u);
		for (int h : x.heads) for (int k : y.heads) if (F.head.count(h) && F.head.count(k)) du = std::min(du, std::fabs(F.head.at(h)->u - F.head.at(k)->u));
		r.anti = r.col >= 0 ? r.col : x.stem >= 0 && y.stem >= 0 ? TimeFacts::offset(du) : -1;
		if (r.col > 0 && !r.second) r.col *= 2;
		r.loose = r.anti >= 0 && r.anti <= FORK;
	}
}

void TimeGraph::add(const State& s, size_t p, int64_t d, int dir, int64_t T, const Emit& emit) const {
	const size_t i = ord[p], M = n.size();
	if (d <= 0) { settle(s, p + 1, T, 0, emit); return; }
	int c0 = s.cols, must = -1; // (într-o coloană de dinaintea ultimei: doar alăturat cu tot ce s-a scris după ea)
	while (c0 > 0 && std::all_of(s.item.begin(), s.item.end(), [&](const Item& e) { return e.col < c0 || rel[e.i * M + i].loose; })) c0--;
	std::array<double, BACK> off;
	off.fill(-1);
	for (int c = c0; c < s.cols; c++) {
		bool no = false, fact = false;
		double w = 1e9;
		for (const Item& e : s.item) if (e.col == c) {
			const Rel& r = rel[e.i * M + i];
			const bool both = n[e.i].note && n[i].note, same = both && e.dir == dir;
			const double z = both && !same && !r.tied ? r.anti : r.col;
			fact = fact || r.col == 0;
			no = no || z < 0 || (same && (r.twice || (r.col > 0 && !r.second)));
			w = std::min(w, z);
		}
		if (fact && no) return;
		if (fact) must = c;
		if (!no) off[(size_t)c] = fact ? 0 : w;
	}
	for (int c = c0; c <= s.cols; c++) {
		if (must >= 0 ? c != must : c < s.cols && off[(size_t)c] < 0) continue;
		State q = s;
		q.item.push_back({i, d, dir, c});
		if (c == s.cols) q.cols++;
		settle(q, p + 1, T, c < s.cols ? off[(size_t)c] : 0, emit);
	}
}

void TimeGraph::settle(const State& s, size_t p, int64_t T, double c, const Emit& emit) const {
	const size_t M = n.size();
	bool shut = s.cols > 0;
	if (s.cols <= BACK) for (size_t q = p; q < M && shut; q++) { // (un semn care mai urmează poate intra în prima coloană?)
		bool may = true, all = true, fact = false;
		for (const Item& e : s.item) {
			const Rel& r = rel[e.i * M + ord[q]];
			if (e.col) may = may && r.loose; else { all = all && (r.col >= 0 || r.anti >= 0); fact = fact || r.col == 0; }
		}
		shut = !(may && (all || fact));
	}
	if (shut) { close(s, T, c, [&](const State& q, double z) { settle(q, p, T, z, emit); }); return; }
	State q = s; // (grupele fără nicio notă de acum încolo nu mai spun nimic)
	q.group.erase(std::remove_if(q.group.begin(), q.group.end(), [&](const Group& g) {
		for (size_t x = p; x < M; x++) if (grp[ord[x]] == g.g) return false;
		return std::none_of(q.item.begin(), q.item.end(), [&](const Item& e) { return grp[e.i] == g.g; });
	}), q.group.end());
	emit(q, c);
}

void TimeGraph::close(const State& s, int64_t T, double c, const Emit& emit) const {
	const size_t M = n.size();
	State q; q.begun = true; q.cols = s.cols - 1; q.group = s.group; q.trace = s.trace; q.at = s.at;
	int64_t t = 0;
	if (s.begun) { t = T; for (const Pend& x : s.pend) t = std::min(t, x.end); }
	int left = s.begun ? 0 : -1; // vocile care pleacă de aici: câte au ajuns (la începutul măsurii, oricâte)
	bool ok = false, need = false;
	for (const Pend& x : s.pend) if (x.end == t) { left += x.f; ok = ok || x.ok; need = need || x.need; } else q.pend.push_back(x);
	struct Edge { int64_t end; size_t i; int dir, many; bool note; }; // (note egale una peste alta: un acord ori tot atâtea voci, `many`; decalate pe sensuri opuse: două voci)
	std::vector<Edge> E;
	bool note = false, rest = false;
	for (const Item& e : s.item) {
		if (e.col) { q.item.push_back(e); q.item.back().col--; continue; }
		if (t + e.d > T) return;
		if (t % ODD && (tup[e.i] < 0 || lead[e.i])) return; // (în afara unui tuplet, și la începutul lui, timpul se împarte doar la 2)
		if (q.trace) q.at.push_back({e.i, t});
		(n[e.i].note ? note : rest) = true;
		const auto x = std::find_if(E.begin(), E.end(), [&](const Edge& y) { return y.note && n[e.i].note && y.end == t + e.d && (y.dir == e.dir || rel[y.i * M + e.i].col == 0); });
		if (x == E.end()) E.push_back({t + e.d, e.i, e.dir, 1, n[e.i].note}); else x->many++;
	}
	// grila metrului: cât sună altă voce, o grupă de grinzi ori un semn cât o jumătate de timp intră pe o jumătate de timp;
	// altfel e o sincopă, pe care cerneala trebuie s-o merite
	if (t % GRID && !q.pend.empty()) for (const Item& e : s.item) if (!e.col && tup[e.i] < 0 && (grp[e.i] < 0 ? e.d >= GRID : std::none_of(s.group.begin(), s.group.end(), [&](const Group& x) { return x.g == grp[e.i]; }))) { c += SYNC; break; }
	// grinda: nota următoare a grupei începe unde se termină cea dinainte, ori după o pauză de sub grindă
	for (const Item& e : s.item) if (!e.col && grp[e.i] >= 0) {
		const auto g = std::find_if(q.group.begin(), q.group.end(), [&](const Group& x) { return x.g == grp[e.i]; });
		if (g == q.group.end()) continue;
		if (g->end >= 0 ? g->end != t : !g->rest) return;
	}
	for (const Item& e : s.item) for (const Item& f : s.item) if (!e.col && !f.col && e.i < f.i && grp[e.i] >= 0 && grp[e.i] == grp[f.i]) return; // (o grindă merge în timp)
	for (Group& g : q.group) if (g.end == t) { g.end = -1; g.rest = rest; }
	for (const Item& e : s.item) if (!e.col && grp[e.i] >= 0) {
		const auto g = std::find_if(q.group.begin(), q.group.end(), [&](const Group& x) { return x.g == grp[e.i]; });
		if (g == q.group.end()) q.group.push_back({grp[e.i], t + e.d, false}); else *g = {grp[e.i], t + e.d, false};
	}
	std::sort(q.group.begin(), q.group.end(), [](const Group& x, const Group& y) { return x.g < y.g; });
	std::sort(E.begin(), E.end(), [](const Edge& x, const Edge& y) { return x.note != y.note ? !x.note : x.end < y.end; });
	need = need && !note;
	if (need && !rest) return;
	// fiecare semn duce cel puțin o voce, iar câte voci intră într-un moment, atâtea ies; vocile în plus ale notelor se
	// plătesc. O pauză fără notă înainte o așteaptă după ea (dintre mai multe pauze, măcar una)
	const std::function<void(size_t, int, double, bool, const std::vector<Pend>&)> flow = [&](size_t i, int l, double z, bool owe, const std::vector<Pend>& P) {
		if (i == E.size()) { if (l <= 0 && !owe) { State r = q; r.pend = P; emit(r, z); } return; }
		if (l >= 0 && l < (int)(E.size() - i)) return;
		const Edge& e = E[i];
		for (int v = 1; v <= (l < 0 ? SHARED : l); v++) for (int carry = 0; carry <= (owe && !e.note ? 1 : 0); carry++) {
			std::vector<Pend> N = P;
			const bool k = e.note || ok, w = !e.note && (!ok || carry);
			const auto x = std::lower_bound(N.begin(), N.end(), e.end, [](const Pend& a, int64_t b) { return a.end < b; });
			if (x != N.end() && x->end == e.end) { x->f += v; x->ok = x->ok || k; x->need = x->need || w; } else N.insert(x, {e.end, v, k, w});
			flow(i + 1, l < 0 ? -1 : l - v, z + (e.note ? FORK * std::max(0, v - e.many) : 0), owe && !carry, N);
		}
	};
	std::sort(q.pend.begin(), q.pend.end(), [](const Pend& x, const Pend& y) { return x.end < y.end; });
	flow(0, left, c, need, q.pend);
}

bool TimeGraph::done(const State& s, int64_t T) { return s.begun && !s.cols && std::all_of(s.pend.begin(), s.pend.end(), [&](const Pend& x) { return x.end == T && !x.need; }); }

std::string TimeGraph::key(const State& s) {
	std::string k;
	const auto put = [&](int64_t v) { for (int b = 0; b < 3; b++) k.push_back((char)((v >> (8 * b)) & 255)); };
	put(s.begun); put((int64_t)s.pend.size());
	for (const Pend& x : s.pend) { put(x.end); put(4 * x.f + 2 * x.ok + x.need); }
	put((int64_t)s.group.size());
	for (const Group& x : s.group) { put(x.g); put(x.end); put(x.rest); }
	for (const Item& x : s.item) { put((int64_t)x.i); put(x.d); put(4 * x.col + x.dir); }
	return k;
}

double TimeGraph::cost(const std::vector<int64_t>& d, const std::vector<int>& dir, int64_t T, std::vector<int64_t>* at) const {
	bool notes = false;
	for (size_t i = 0; i < n.size(); i++) notes = notes || (d[i] > 0 && n[i].note);
	if (!notes) return -1;
	std::map<std::string, std::pair<State, double>> now, next;
	now[""] = {State(), 0};
	now[""].first.trace = at != nullptr;
	for (size_t p = 0; p < n.size(); p++) {
		next.clear();
		for (const auto& s : now) add(s.second.first, p, d[ord[p]], dir[ord[p]], T, [&](const State& q, double c) {
			const double z = s.second.second + c;
			const auto f = next.emplace(key(q), std::make_pair(q, z));
			if (!f.second && z < f.first->second.second) f.first->second = {q, z};
		});
		now.swap(next);
	}
	const std::pair<State, double>* best = nullptr;
	for (const auto& s : now) if (done(s.second.first, T) && (!best || s.second.second < best->second)) best = &s.second;
	if (best && at) { at->assign(n.size(), 0); for (const auto& x : best->first.at) (*at)[x.first] = x.second; }
	return best ? best->second : -1;
}

int64_t ticks(const Rat& d) { return TICK % d.den() ? -1 : d.num() * (TICK / d.den()); }

} // namespace detail

} // namespace brain
