// IDSR · port C++17 · inspect.js: inspecția LOCALĂ 2D, SEPARATĂ de extractorul de linii (port 1:1, calea DEFAULTS).
// Modulul e decuplat de motor: primește imaginea originală și rezultatul final al lui lines (res.lines + polaritatea),
// STRICT pentru citire, și răspunde la întrebări locale pur geometrice (mase reziduale, capete, discuri, coridoare).
// Motorul nu depinde de el: executabilul îl rulează doar când cererea are „want” (și se poate construi fără el,
// INSPECT=0 ./build.sh → IDSR_NO_INSPECT, caz în care „want” e refuzat explicit).
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <memory>
#include <string>
#include <vector>

#include "../io/json.hpp"
#include "../js/js.hpp"
#include "../lines/lines.hpp"

namespace inspect {

struct Ellipse { double cx = 0, cy = 0, a = 0, b = 0, angle = 0, rms = 0; int used = 0, total = 0; };
// describe(): masa (publicMass = fără pixeli la ieșire; masses() adaugă id-ul la sfârșit)
struct Mass {
	double x = 0, y = 0, area = 0, inscribed = 0;
	double ma = 0, mb = 0, mangle = 0; // moments { a, b, angle }
	bool hasEllipse = false; Ellipse ellipse;
	bool hasHoleEllipse = false; Ellipse holeEllipse;
	double holeArea = 0, fill = 0; bool hollow = false;
	bool hasCenterRatio = false; double centerRatio = 0;
	bool hasSolidity = false; double solidity = 0;
	bool centerEmpty = false;
	int bbox[4] = {0, 0, 0, 0};
	std::vector<int> pix;
	bool hasId = false; int id = 0;
};
struct EndFast { int line = 0, end = 0; double x = 0, y = 0, dx = 0, dy = 0; bool hasMass = false; int mass = 0; double massDist = 0; };
struct EndRes { int line = 0, end = 0; double x = 0, y = 0, dx = 0, dy = 0; bool hasMass = false; Mass mass; double massDist = 0, radius = 0; };
struct Along { Mass mass; double s = 0, t = 0; std::string side; double offset = 0, contact = 0, s0 = 0, s1 = 0, cx = 0, cy = 0; bool hollow = false, centerEmpty = false; double area = 0; };

struct Ctx; // contextul (modelul cernelii, indexul segmentelor), intern

// prepare(image, result): contextul se pregătește o dată și răspunde apoi la întrebări locale
class Inspector {
public:
	// gray: imaginea ORIGINALĂ (0 = negru … 1 = alb), w × h; lines: res.lines finale (după finalize); light: stats.polarity
	Inspector(const js::F32& gray, int w, int h, const std::vector<lines::LineP>& lines, bool light);
	~Inspector();
	const std::vector<Mass>& masses();
	std::vector<EndFast> ends();
	bool inspectEnd(int lineId, int end, EndRes& out);                                                  // false = null
	std::vector<Mass> inspectRegion(double x, double y, double r, const int* exclude, const std::vector<int>* keep);
	bool inspectAlong(int lineId, std::vector<Along>& out);                                              // false = null
private:
	std::unique_ptr<Ctx> ctx;
	bool hasGlobal = false; std::vector<Mass> global; std::vector<int32_t> label;
	void residual();
};

// ------------------------------------------------------------------ protocolul „want” (citit înainte de detecție)
//   {"q":"masses"}                                  → P.masses()
//   {"q":"ends"}                                    → P.ends()
//   {"q":"region","x":X,"y":Y,"r":R,"exclude":id|null,"keep":[id…]|null} → P.inspectRegion(x, y, r, exclude, keep)
//   {"q":"end","line":id,"end":0|1}                 → P.inspectEnd(id, end)
//   {"q":"end","line":"*"}                          → pentru fiecare linie din res.lines: [inspectEnd(id, 0), inspectEnd(id, 1)]
//   {"q":"along","line":id}                         → P.inspectAlong(id)
//   {"q":"along","line":"*"}                        → pentru fiecare linie din res.lines: inspectAlong(id)
struct Query {
	std::string q; double x = 0, y = 0, r = 0;
	bool hasExclude = false; int exclude = 0; bool hasKeep = false; std::vector<int> keep;
	bool all = false; int line = 0, end = 0;
};
std::vector<Query> parseWant(const io::JV& want); // aruncă la orice formă necunoscută (nimic nu se ignoră în tăcere)
// răspunsurile, în ordinea întrebărilor; o întrebare care aruncă (ca JS) dă {"error":"…"} în locul ei
void writeAnswers(io::JW& j, Inspector& P, const std::vector<Query>& qs, const std::vector<lines::LineP>& lines);

} // namespace inspect
