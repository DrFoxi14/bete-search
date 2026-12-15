#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p data/int-results
c++ -std=c++17 -Wall -Wextra -O3 integral/unit.cpp -o data/int-unit
data/int-unit
c++ -std=c++17 -Wall -Wextra -O3 integral/graph.cpp -o data/integral
node integral/check.js
node integral/rotate.js
node integral/test.js
