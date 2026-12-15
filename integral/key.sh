#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/key-test.js
node integral/key-stage.js
node integral/key-audit.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --key
node integral/rhythm-audit.js --key
node - <<'JS'
const assert=require('assert/strict')
for(const page of require('./data/muscima-pp/splits.json').waves.v1.pages){
	const read=s=>require('./data/int-results/integral-rhythm-'+s+'/'+page+'.json')
	assert.deepEqual(read('key'),read('accidental'))
}
JS
