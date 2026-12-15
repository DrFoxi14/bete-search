#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
c++ -std=c++17 -Wall -Wextra -O3 integral/shared.cpp -o data/int-shared
c++ -std=c++17 -Wall -Wextra -O3 integral/shared-unit.cpp -o data/int-shared-unit
data/int-shared-unit
node integral/shared.js
node integral/project.js
node tools/muscima/evaluate.js v1 --out=data/int-results/integral-shared > data/int-results/shared-eval.log
node integral/score-shared.js
node integral/review-shared.js
