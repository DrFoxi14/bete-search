// IDSR · port C++17 · granița Straturilor 2 / 3 · PROFILUL DE ATAȘAMENTE PE CERNEALĂ (Blocul A; mandatul CLAUDE.md §7).
// Pentru fiecare trăsătură transversală (candidat de tijă, tijă, bară) spune CE cerneală e prinsă de ea și UNDE de-a
// lungul ei: numai incidență și ordine, citite pe masca de cerneală a paginii (R.model), în cadrul θ al portativelor.
// Nicio interpretare muzicală aici: capul, grinda și steagul le hotărăște noteCore din acest profil.
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <array>
#include <cstdint>
#include <vector>

#include "relations.hpp"

namespace relations {

// contactul unei panglici cu o componentă de cerneală liberă
struct AttContact {
	int comp = -1;
	int s0 = -1, s1 = -1;       // intervalul lipit, în pași de-a lungul panglicii (−1 = atinsă doar prin gol)
	int gap[2] = {-1, -1};      // golul de hârtie până la componentă în vecinătatea capătului 0 / 1 (pași; −1 = nu)
	double lat = 0;             // cât iese componenta lateral din coarda trăsăturii (pași)
};
// ce întâlnește prelungirea unui capăt: altă panglică (rib) ori o componentă liberă (comp), la g pași
struct AttProbe { int g = 0, rib = -1, comp = -1; };
struct AttRibbon {
	int stroke = -1, len = 0, hw = 1;
	double w = 1, S = 0, zone = 0; // lățimea ei (mediana rulărilor pe direcția portativului), S al portativului ei, zona de capăt — în pași
	std::vector<std::array<double, 2>> pts; // axa (scheletul trăsăturii), un punct la fiecare pas
	std::vector<AttContact> atts;
	std::vector<int> direct;       // panglicile peste care se suprapune (ies din aceeași cerneală)
	std::vector<AttProbe> probe[2];
	// contactul stă la capătul e: lipit în zona capătului, ori atins doar prin golul din vecinătatea lui
	bool at(const AttContact& a, int e) const { return a.s0 >= 0 ? (e == 0 ? a.s0 <= zone : a.s1 >= len - zone) : a.gap[e] >= 0; }
	const AttContact* with(int comp) const { for (const auto& a : atts) if (a.comp == comp) return &a; return nullptr; }
};
struct AttComp { int n = 0; bool inBand = true; std::vector<int> ribs; double u0 = 0, u1 = 0, v0 = 0, v1 = 0; /* cutia în cadrul θ (pași) */ };
struct AttMap {
	bool ok = false;
	int w = 0, h = 0;
	double fx = 1, fy = 1;
	double ux = 1, uy = 0;         // un pas pe direcția portativului, în pixelii măștii de lucru
	std::vector<uint8_t> ink;      // masca de lucru: 1 = cerneală de simbol, 2 = linie pură de portativ, 0 = hârtie
	std::vector<int> lab;          // pixel al măștii de lucru → componenta liberă (−1)
	std::vector<AttRibbon> ribs;
	std::vector<int> ribOf;        // trăsătură → panglică (−1)
	std::vector<AttComp> comps;
	int compAt(double x, double y) const; // componenta liberă de sub punctul (x, y) al grafului (−1)
	double uOf(const AttRibbon& r) const { const auto& p = r.pts[r.pts.size() / 2]; return p[0] * ux + p[1] * uy; } // mijlocul panglicii, pe direcția portativului
	// câte fâșii de cerneală din componentele date taie normala dusă prin pasul U (între V0 și V1)
	int runsAt(double U, double V0, double V1, const std::vector<int>& cs) const;
};
// order: trăsăturile care primesc panglică, în ordinea în care își revendică cerneala (tijele întâi)
AttMap inkAttachments(const lines::InkModel& M, double fx, double fy, const StaffGeom& SG, const Topo& T, const std::vector<int>& order);

} // namespace relations
