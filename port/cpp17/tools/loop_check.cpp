// IDSR · port C++17 · verificarea colțului unei bucle închise de schelet (lines::loopCorner, skeleton.cpp pasul 8), pe
// bucle construite direct, fără imagine (test/relations-cpp.js, [0]). Nu face parte din motor.
//   loop_check            → câte o linie pe caz; codul de ieșire 0 = toate cazurile dau ce trebuie
//   loop_check --version  → amprenta surselor (aceeași ca la idsr)
// Fereastra are mm puncte de fiecare parte a lui k; pe o buclă de N puncte brațele sunt disjuncte doar dacă
// 2·mm + 1 ≤ N (adică 2·mm < N). Altfel cotitura nu e definită: bucla rămâne întreagă (k = −1), fără nicio tăietură.
#include <cmath>
#include <cstdio>
#include <cstring>
#include <stdexcept>
#include <string>
#include <vector>

#include "../src/lines/lines.hpp"

#ifndef IDSR_SRC_FP
#define IDSR_SRC_FP "necunoscută"
#endif

using lines::SkPt;

// bucla închisă: N puncte distincte + primul repetat la sfârșit (dense[0] = dense[N])
static std::vector<SkPt> closeLoop(std::vector<SkPt> p) { p.push_back(p[0]); return p; }
static std::vector<SkPt> circle(int N, double R) {
	std::vector<SkPt> p;
	for (int k = 0; k < N; k++) p.push_back(SkPt{R * std::cos(2 * M_PI * k / N), R * std::sin(2 * M_PI * k / N), 1, false});
	return closeLoop(p);
}
static std::vector<SkPt> square(int side) { // 4·side puncte, vârfurile la 0, side, 2·side, 3·side
	std::vector<SkPt> p;
	const int c[5][2] = {{0, 0}, {1, 0}, {1, 1}, {0, 1}, {0, 0}};
	for (int s = 0; s < 4; s++) for (int k = 0; k < side; k++) {
		const double f = (double)k / side;
		p.push_back(SkPt{(c[s][0] + f * (c[s + 1][0] - c[s][0])) * side, (c[s][1] + f * (c[s + 1][1] - c[s][1])) * side, 1, false});
	}
	return closeLoop(p);
}

int main(int argc, char** argv) {
	if (argc == 2 && !std::strcmp(argv[1], "--version")) { std::printf("{\"src\":\"%s\"}\n", IDSR_SRC_FP); return 0; }
	if (argc != 1) { std::fprintf(stderr, "folosire: loop_check  |  loop_check --version\n"); return 2; }
	int bad = 0;
	// want: −1 = bucla rămâne întreagă; −2 = un colț oarecare (cotitura dată de turn); altfel indicii acceptați (vârfurile)
	struct Case { const char* name; std::vector<SkPt> dense; long mm; long want; std::vector<long> at; double turn; };
	const double DEG = M_PI / 180;
	const std::vector<Case> cases = {
		{"bucla minusculă: N = 7, mm = 9 (mm > N: indicele vechi (k − mm + N) % N = −2)", circle(7, 1.2), 9, -1, {}, 0},
		{"brațele se suprapun: N = 7, mm = 4 (2·mm ≥ N)", circle(7, 1.2), 4, -1, {}, 0},
		{"la limită: N = 9, mm = 4 (2·mm < N)", circle(9, 1.5), 4, -2, {}, 4 * 360.0 / 9 * DEG},
		{"cerc: N = 40, mm = 3", circle(40, 6), 3, -2, {}, 3 * 360.0 / 40 * DEG},
		{"pătrat: 4 × 10 puncte, mm = 2", square(10), 2, 0, {0, 10, 20, 30}, 90 * DEG},
	};
	for (const Case& c : cases) {
		const long N = (long)c.dense.size() - 1;
		std::string got, err;
		lines::LoopCorner r;
		bool threw = false;
		try { r = lines::loopCorner(c.dense, c.mm); } catch (const std::exception& e) { threw = true; err = e.what(); }
		bool ok;
		if (threw) ok = false;
		else if (c.want == -1) ok = r.k == -1;
		else {
			ok = r.k >= 0 && r.k < N && std::fabs(r.turn - c.turn) < 1e-9;
			if (ok && !c.at.empty()) { bool in = false; for (long v : c.at) in = in || v == r.k; ok = in; }
		}
		if (threw) got = "aruncă: " + err;
		else if (r.k < 0) got = "k = −1 (bucla rămâne întreagă)";
		else { char b[96]; std::snprintf(b, sizeof b, "k = %ld, cotitura %.3f°", r.k, r.turn / DEG); got = b; }
		std::printf("%s %s → %s\n", ok ? "✓" : "✗", c.name, got.c_str());
		if (!ok) bad++;
	}
	return bad ? 1 : 0;
}
