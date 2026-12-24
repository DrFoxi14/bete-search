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
constexpr int SHARED = 3;                // vocile nescrise dincolo de care o așezare nu mai e o citire
constexpr size_t LIMIT = 20000;          // pașii căutării (resursă, nu criteriu)
}

TimeFacts::TimeFacts(const In& in) {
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

double TimeGraph::cost(const std::vector<int64_t>& d, const std::vector<int>& dir, int64_t T, double cap) const {
	const size_t M = n.size();
	std::vector<size_t> id; // semnele active, în ordinea portativului
	bool notes = false;
	for (size_t i : ord) if (d[i] > 0) { id.push_back(i); notes = notes || n[i].note; }
	const size_t N = id.size();
	if (!notes) return -1;
	const auto R = [&](size_t a, size_t b) -> const Rel& { return rel[id[a] * M + id[b]]; };
	const auto note = [&](size_t a) { return n[id[a]].note; };
	std::vector<int> col(N, -1);
	std::vector<int64_t> at(N), end(N), when(N + 1, 0);
	int cols = 0;
	std::vector<int64_t> left(N + 1, 0); // durata semnelor de la i încolo: capătul cel mai apropiat trebuie dus cu ele până la T
	for (size_t i = N; i-- > 0;) left[i] = left[i + 1] + d[id[i]];
	// momentele coloanelor de la c0 încolo, pentru primele k semne; la sfârșit, toate capetele rămase sunt T
	const auto times = [&](size_t k, int c0) {
		for (int c = c0; c < cols; c++) {
			if (c) {
				int64_t next = INT64_MAX;
				for (size_t e = 0; e < k; e++) if (col[e] < c && end[e] > when[(size_t)c - 1]) next = std::min(next, end[e]);
				if (next == INT64_MAX) return false;
				when[(size_t)c] = next;
			}
			for (size_t e = 0; e < k; e++) if (col[e] == c) { at[e] = when[(size_t)c]; end[e] = at[e] + d[id[e]]; if (end[e] > T) return false; }
		}
		if (k) { int64_t low = T; for (size_t e = 0; e < k; e++) if (end[e] > when[(size_t)cols - 1]) low = std::min(low, end[e]); if (T - low > left[k]) return false; }
		if (k == N) for (size_t e = 0; e < N; e++) if (end[e] > when[(size_t)cols - 1] && end[e] != T) return false;
		return true;
	};
	const auto beams = [&] {
		for (size_t a = 0; a < N; a++) {
			size_t next = N;
			for (size_t b = 0; b < N; b++) if (a != b && R(a, b).tied && (at[a] < at[b] || (at[a] == at[b] && a < b)) && (next == N || at[b] < at[next])) next = b;
			if (next == N || at[next] == end[a]) continue;
			bool rest = false;
			for (size_t r = 0; r < N; r++) rest = rest || (!note(r) && at[r] == end[a]);
			if (at[next] < end[a] || !rest) return false;
		}
		return true;
	};
	const auto rests = [&] { // fiecare pauză are pe lanțul ei, înainte ori după ea, o notă
		std::vector<uint8_t> ok[2];
		for (int back = 0; back < 2; back++) {
			for (size_t e = 0; e < N; e++) ok[back].push_back(note(e));
			for (bool grew = true; grew;) { grew = false; for (size_t a = 0; a < N; a++) for (size_t b = 0; b < N; b++) if (!ok[back][a] && ok[back][b] && (back ? end[b] == at[a] : end[a] == at[b])) grew = ok[back][a] = 1; }
		}
		for (size_t e = 0; e < N; e++) if (!ok[0][e] && !ok[1][e]) return false;
		return true;
	};
	double best = -1; // (cel mult cap: mai scump nu mai contează)
	size_t steps = 0;
	// fluxul minim: fiecare semn duce cel puțin o voce, iar câte voci intră într-un moment, atâtea ies; se numără vocile în
	// plus duse de note
	const auto shares = [&] {
		struct Edge { int64_t a, b; bool note; size_t by; int many; }; // (note egale una peste alta: un acord ori tot atâtea voci, `many`; decalate pe sensuri opuse: două voci)
		std::vector<Edge> E;
		for (size_t e = 0; e < N; e++) {
			const auto x = std::find_if(E.begin(), E.end(), [&](const Edge& y) { return y.note && note(e) && y.a == at[e] && y.b == end[e] && (dir[id[y.by]] == dir[id[e]] || R(y.by, e).col == 0); });
			if (x == E.end()) E.push_back({at[e], end[e], note(e), e, 1}); else x->many++;
		}
		std::sort(E.begin(), E.end(), [](const Edge& x, const Edge& y) { return x.a < y.a || (x.a == y.a && !x.note && y.note); });
		std::vector<int> f(E.size(), 0);
		int low = SHARED + 1;
		const std::function<void(size_t, int, int)> flow = [&](size_t i, int left, int c) { // left: vocile care mai trebuie să plece din momentul lui E[i] (−1: momentul 0, oricâte)
			if (c >= low || ++steps > LIMIT) return;
			if (i == E.size()) { if (left <= 0) low = c; return; }
			if (i == 0 || E[i].a != E[i - 1].a) {
				if (left > 0) return;
				if (i) { left = 0; for (size_t q = 0; q < i; q++) if (E[q].b == E[i].a) left += f[q]; }
			}
			for (int v = 1; v <= (left < 0 ? 3 : left); v++) { f[i] = v; flow(i + 1, left < 0 ? -1 : left - v, c + (E[i].note ? std::max(0, v - E[i].many) : 0)); }
		};
		flow(0, -1, 0);
		return low > SHARED ? -1 : low;
	};
	const std::function<void(size_t, double)> put = [&](size_t i, double off) {
		if (off >= (best < 0 ? cap : best) || ++steps > LIMIT) return;
		if (i == N) { if (beams() && rests()) if (const int s = shares(); s >= 0 && off + FORK * s < (best < 0 ? cap : best)) best = off + FORK * s; return; }
		std::array<double, 3> off3{-1, -1, -1};
		int must = -1;
		int c0 = cols; // (într-o coloană de dinaintea ultimei: doar alăturat cu tot ce s-a scris după ea)
		while (c0 > std::max(0, cols - 3)) {
			bool ok = true;
			if (c0 < cols) for (size_t e = 0; e < i && ok; e++) ok = col[e] < c0 || R(e, i).loose;
			if (!ok) break;
			c0--;
		}
		for (int c = c0; c < cols; c++) {
			bool no = false, fact = false;
			double w = 1e9;
			for (size_t e = 0; e < i; e++) if (col[e] == c) {
				const Rel& r = R(e, i);
				const bool both = note(e) && note(i), same = both && dir[id[e]] == dir[id[i]];
				const double z = both && !same && !r.tied ? r.anti : r.col;
				if (r.col == 0) fact = true;
				no = no || z < 0 || (same && (r.twice || (r.col > 0 && !r.second)));
				w = std::min(w, z);
			}
			if (fact && no) return;
			if (fact) must = c;
			if (!no) off3[(size_t)(c - c0)] = fact ? 0 : w;
		}
		for (int c = c0; c < cols; c++) if (off3[(size_t)(c - c0)] >= 0 && (must < 0 || must == c)) { col[i] = c; if (times(i + 1, c)) put(i + 1, off + off3[(size_t)(c - c0)]); col[i] = -1; times(i, c); }
		if (must >= 0) return;
		col[i] = cols++; if (times(i + 1, cols - 1)) put(i + 1, off); col[i] = -1; cols--;
	};
	put(0, 0);
	return best;
}

int64_t ticks(const Rat& d) { return 1024 % d.den() ? -1 : d.num() * (1024 / d.den()); }

} // namespace detail

} // namespace brain
