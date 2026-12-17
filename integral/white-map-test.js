'use strict';
const assert = require('node:assert/strict');
const { mapPaper } = require('./white-map');

function oracle(im) {
	const labels = new Int32Array(im.width * im.height).fill(-1);
	const regions = [];
	for (let i = 0; i < labels.length; i++) {
		if (im.v[i] !== 0 || labels[i] !== -1) continue;
		const id = regions.length;
		const todo = [i];
		labels[i] = id;
		let area = 0;
		let border = false;
		while (todo.length) {
			const k = todo.pop();
			const x = k % im.width, y = Math.floor(k / im.width);
			area++;
			border ||= x === 0 || y === 0 || x === im.width - 1 || y === im.height - 1;
			for (const n of [x ? k - 1 : -1, x + 1 < im.width ? k + 1 : -1, y ? k - im.width : -1, y + 1 < im.height ? k + im.width : -1]) {
				if (n >= 0 && im.v[n] === 0 && labels[n] === -1) { labels[n] = id; todo.push(n); }
			}
		}
		regions.push({ id, area, border });
	}
	return { labels, regions };
}

function check(im) {
	const original = im.v.slice();
	const got = mapPaper(im), want = oracle(im);
	assert.deepEqual(Array.from(got.labels), Array.from(want.labels));
	assert.deepEqual(got.regions, want.regions);
	assert.deepEqual(im.v, original);
}
check({ width: 3, height: 3, v: Uint8Array.from([0,255,255,255,0,255,255,255,0]) });
check({ width: 5, height: 5, v: Uint8Array.from([255,255,255,255,255,255,0,0,0,255,255,0,255,0,255,255,0,0,0,255,255,255,255,255,255]) });
check({ width: 4, height: 3, v: Uint8Array.from([0,0,255,0,0,255,255,0,0,0,0,0]) });
for (let seed = 1; seed < 80; seed++) {
	let n = seed;
	const v = new Uint8Array(63);
	for (let i = 0; i < v.length; i++) { n = (n * 48271) % 2147483647; v[i] = n % 3 === 0 ? 0 : 255; }
	check({ width: 9, height: 7, v });
}
console.log('white-map tests passed');
