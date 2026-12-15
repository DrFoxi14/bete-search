#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/bridge-test.js
sh integral/detached.sh
sh integral/junctions.sh
sh integral/incidence.sh
sh integral/rhythm.sh
sh integral/partition.sh
