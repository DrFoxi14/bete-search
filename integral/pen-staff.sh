#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-staff-stage.js
node integral/rhythm-stage.js --pen-staff
node integral/rhythm-audit.js --pen-staff
node integral/pen-staff-audit.js
