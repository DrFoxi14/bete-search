#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/partition-test.js
node integral/rhythm-test.js
node integral/partition-stage.js --circuit
node integral/circuit-test.js
node integral/rejoin-stage.js
for stage in circuit rejoin
do
	node integral/partition-audit.js "--$stage"
	node integral/rhythm-stage.js "--$stage"
	node integral/rhythm-audit.js "--$stage"
done
