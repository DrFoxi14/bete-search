#!/bin/sh
# engine2 · construiește binarul (C++17, numai biblioteca standard): engine2/build/engine2
set -e
cd "$(dirname "$0")"
mkdir -p build
${CXX:-clang++} -std=c++17 -O2 -Wall -Wextra -pedantic -o build/engine2 src/main.cpp src/ink.cpp src/staff.cpp src/field.cpp src/detect.cpp src/again.cpp src/render.cpp src/synth.cpp src/contract.cpp
