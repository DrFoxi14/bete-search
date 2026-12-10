#!/bin/sh
# IDSR · port C++17 · construcția: doar STL, clang++ -std=c++17 -O3, fără contracții FMA (paritate cu V8).
#   ./build.sh            → build/idsr (motorul + src/inspect/, rulat doar la cererile cu "want") + build/rat_check,
#                           build/loop_check, build/idsr_inject (unelte de test)
#   INSPECT=0 ./build.sh  → build/idsr fără inspect (producție: "want" e refuzat explicit)
#   CXX=g++ ./build.sh    → alt compilator C++17
#   OUT=build/idsr-app INSPECT=0 ./build.sh → executabilul de producție al aplicației (app/server), lângă build/idsr
# Amprenta surselor (src/** + tools/** + build.sh, în ordinea octeților a căilor: cale, \0, conținut, \0 — aceeași în
# test/parity/engine-cpp.js) intră în binar: `idsr --version` o dă, iar testele refuză un binar mai vechi decât sursele.
set -eu
cd "$(dirname "$0")"
CXX="${CXX:-clang++}"
FLAGS="-std=c++17 -O3 -ffp-contract=off -fno-fast-math -Wall -Wextra"
OUT="${OUT:-build/idsr}"
mkdir -p build

# 1. std::to_chars pentru double (forma cea mai scurtă exactă, folosită de scrierea JSON) trebuie să compileze și să
#    dea forma corectă pe acest compilator; altfel construcția se oprește aici, explicit.
cat > build/tc_check.cpp <<'CPP'
#include <charconv>
#include <cstdio>
#include <cstring>
int main() {
	const double v[] = {0.1, 1e21, 5e-324, 123.456, -0.0, 1.7976931348623157e308};
	const char* want[] = {"0.1", "1e+21", "5e-324", "123.456", "-0", "1.7976931348623157e+308"};
	for (int i = 0; i < 6; i++) {
		char b[64]; auto r = std::to_chars(b, b + sizeof b, v[i]); *r.ptr = 0;
		if (r.ec != std::errc() || std::strcmp(b, want[i])) { std::printf("to_chars(%d) = %s, aștept %s\n", i, b, want[i]); return 1; }
	}
	return 0;
}
CPP
if ! $CXX -std=c++17 -O2 build/tc_check.cpp -o build/tc_check 2> build/tc_check.log; then
	echo "build.sh: std::to_chars(double) NU compilează cu $CXX (vezi build/tc_check.log)" >&2; exit 1
fi
build/tc_check || { echo "build.sh: std::to_chars(double) dă o formă greșită cu $CXX" >&2; exit 1; }

# 2. amprenta surselor
if command -v sha256sum > /dev/null 2>&1; then SHA="sha256sum"; else SHA="shasum -a 256"; fi
SRC_FP=$(for f in $(find src tools -type f | LC_ALL=C sort) build.sh; do printf '%s\000' "$f"; cat "$f"; printf '\000'; done | $SHA | cut -c1-16)

# 3. motorul: lines.js + nucleul relations.js + Stratul 4 nativ (src/brain/) + formatul .idsr (src/format/); inspect.js e un modul separat: motorul nu
#    depinde de el. În paralel: build/idsr_inject (UNEALTĂ DE TEST, tools/idsr_inject.cpp: semnale injectate în contractul
#    Stratului 3 înainte de Stratul 4; folosită de test/idsr-format.js pentru citire-concurentă, pe care Stratul 3 nu o emite încă)
$CXX $FLAGS -DIDSR_SRC_FP="\"$SRC_FP\"" tools/idsr_inject.cpp src/lines/*.cpp src/relations/*.cpp src/brain/*.cpp src/format/*.cpp -o build/idsr_inject &
INJ=$!
if [ "${INSPECT:-1}" = "0" ]; then
	$CXX $FLAGS -DIDSR_NO_INSPECT -DIDSR_SRC_FP="\"$SRC_FP\"" src/main.cpp src/lines/*.cpp src/relations/*.cpp src/brain/*.cpp src/format/*.cpp -o "$OUT"
else
	$CXX $FLAGS -DIDSR_SRC_FP="\"$SRC_FP\"" src/main.cpp src/lines/*.cpp src/relations/*.cpp src/brain/*.cpp src/format/*.cpp src/inspect/*.cpp -o "$OUT"
fi
echo "$OUT (surse $SRC_FP)"
wait $INJ
echo "build/idsr_inject"

# 4. verificarea aritmeticii exacte a Stratului 4 (src/brain/rat.hpp), folosită de test/brain-cpp.js
$CXX $FLAGS -DIDSR_SRC_FP="\"$SRC_FP\"" tools/rat_check.cpp -o build/rat_check
echo "build/rat_check"

# 5. colțul unei bucle închise de schelet (lines::loopCorner, src/lines/util.cpp), pe bucle construite direct;
#    rulat de test/relations-cpp.js
$CXX $FLAGS -DIDSR_SRC_FP="\"$SRC_FP\"" tools/loop_check.cpp src/lines/util.cpp -o build/loop_check
echo "build/loop_check"
