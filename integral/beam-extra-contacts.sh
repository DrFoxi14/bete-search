#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-extra-contacts
node integral/beam-extra-contacts-stage.js --beam-extra-contacts
node integral/beam-inner-audit.js --beam-extra-contacts
node integral/pair-ledger.js --beam-extra-contacts
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-extra-contacts
node integral/rhythm-audit.js --beam-extra-contacts
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-inner.json')
const current=require('./data/int-results/rhythm-beam-extra-contacts.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-extra-contacts
