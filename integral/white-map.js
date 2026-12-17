'use strict';

function mapPaper(im) {
	const { width, height, v } = im;
	const size = width * height;
	const labels = new Int32Array(size);
	labels.fill(-1);
	const queue = new Int32Array(size);
	const regions = [];

	for (let start = 0; start < size; start++) {
		if (v[start] !== 0 || labels[start] !== -1) continue;
		const id = regions.length;
		let head = 0;
		let tail = 0;
		let area = 0;
		let border = false;
		labels[start] = id;
		queue[tail++] = start;
		while (head < tail) {
			const k = queue[head++];
			const x = k % width;
			const y = Math.floor(k / width);
			area++;
			if (x === 0 || y === 0 || x === width - 1 || y === height - 1) border = true;
			if (x > 0 && v[k - 1] === 0 && labels[k - 1] === -1) { labels[k - 1] = id; queue[tail++] = k - 1; }
			if (x + 1 < width && v[k + 1] === 0 && labels[k + 1] === -1) { labels[k + 1] = id; queue[tail++] = k + 1; }
			if (y > 0 && v[k - width] === 0 && labels[k - width] === -1) { labels[k - width] = id; queue[tail++] = k - width; }
			if (y + 1 < height && v[k + width] === 0 && labels[k + width] === -1) { labels[k + width] = id; queue[tail++] = k + width; }
		}
		regions.push({ id, area, border });
	}
	return { labels, regions };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { mapPaper };
else globalThis.mapPaper = mapPaper;
