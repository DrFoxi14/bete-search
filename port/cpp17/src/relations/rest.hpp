// IDSR · port C++17 · STRATUL 3 · PAUZA DE MĂSURĂ prin excludere pe cerneală (mandatul CLAUDE.md §7: modul dedicat
// pauzelor). Vezi rest.cpp pentru regulă și declarația §5.
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <array>
#include <vector>

#include "attach.hpp"

namespace relations {

// o bară a contractului: id-ul de ieșire, trăsătura ei și portativele pe care le taie
struct RestBar { int id = 0, stroke = -1; std::vector<int> staves; };
// blocul singur din zona unei măsuri închise: portativul, barele măsurii (id-uri de ieșire), rândul de care e lipit și
// partea lui în cadrul θ (+1 = spre +n0, −1 = spre −n0), componenta de cerneală liberă (AttMap::comps), centrul și cutia
// în unitățile grafului, partea din lungimea lui pe care atinge rândul
struct MeasureRest { int staff = 0, barL = 0, barR = 0, row = 0, side = 0, comp = -1; double x = 0, y = 0; std::array<double, 4> box{{0, 0, 0, 0}}; double contact = 0; };

std::vector<MeasureRest> measureRests(const lines::InkModel& M, const AttMap& A, const StaffGeom& SG, const std::vector<RestBar>& bars);

} // namespace relations
