#!/bin/sh
# IDSR · port C++17 · construcția: doar STL, clang++ -std=c++17 -O3, fără contracții FMA (paritate cu V8).
#   ./build.sh            → build/idsr
#   CXX=g++ ./build.sh    → alt compilator C++17
set -eu
cd "$(dirname "$0")"
CXX="${CXX:-clang++}"
FLAGS="-std=c++17 -O3 -ffp-contract=off -fno-fast-math -Wall -Wextra"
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

# 2. motorul
$CXX $FLAGS src/main.cpp src/lines/*.cpp -o build/idsr
echo "build/idsr"
