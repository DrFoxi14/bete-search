// IDSR · port C++17 · Stratul 3 · modulul de simboluri din imagine (sprint MUSCIMA, Blocul 2; mandatul CLAUDE.md §7).
// Lucrează pe masca de cerneală a paginii (R.model), cu liniile portativelor scoase, pe componentele ei conexe și pe
// proiecțiile lor în cadrul θ al portativului (u pe direcția liniilor, poziția pe normală, în S). Fără px absoluți: toate
// mărimile sunt S (spațiul) și t (grosimea liniei) ale portativului, calibrate pe pagină. Simbolurile găsite se scot din
// piscina capetelor / tijelor / barelor (noteCore) și din cerneala neexplicată (build), și se expun în `symbols`.
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <string>
#include <vector>

#include "relations.hpp"

namespace relations {

// o componentă conexă a cernelii fără liniile portativului, văzută de portativul ei
struct SymCC {
	int id = 0, n = 0, staff = -1;
	int x0 = 0, y0 = 0, x1 = 0, y1 = 0;       // cutia în pixelii măștii de lucru
	double u0 = 0, u1 = 0, p0 = 0, p1 = 0;   // întinderea pe u (în S, de la U0 al portativului) și pe poziții (în S)
	double uc = 0, pc = 0;                   // centrul
	bool multi = false;                      // are cerneală între liniile altui portativ (acoladă, bara sistemului)
	int holes = 0;                           // găurile: hârtie închisă de componentă (≥ t² pixeli)
	std::array<int, 4> sp{{0, 0, 0, 0}};     // traversările spațiilor interioare (poz −1,5 −0,5 0,5 1,5): rulările componentei
};
struct Symbol {
	std::string kind;                        // "cheie-sol" · "cheie-fa" · "cheie-do" · "diez" · "becar-sau-diez"
	int staff = -1;
	std::vector<int> ccs;
	double u0 = 0, u1 = 0, p0 = 0, p1 = 0;
	std::string note;
};
struct SymbolMap {
	bool ok = false;
	int w = 0, h = 0;
	double fx = 1, fy = 1;
	std::vector<int> lab;                    // pixel al măștii de lucru → componentă (−1 = hârtie ori linie de portativ)
	std::vector<SymCC> ccs;
	std::vector<Symbol> syms;
	std::vector<int> symOfCC;                // componentă → simbol (−1)
	// simbolul pixelului de cerneală cel mai apropiat de punctul (x, y) al grafului, căutat pe pătrate concentrice până la r
	// pixeli de lucru (prima componentă întâlnită hotărăște); −1 = cerneala altei componente (niciun simbol); −2 = nicio
	// cerneală rămasă până la r (hârtie ori linie de portativ scoasă: punctul nu spune nimic despre simbol)
	int symAt(double x, double y, int r) const;
};
SymbolMap findSymbols(const lines::InkModel& M, double fx, double fy, const StaffGeom& SG);

} // namespace relations
