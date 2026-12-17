'use strict'
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {decodeGray}=require('../../tools/muscima/png')
const pages=require('../../data/muscima-pp/splits.json').waves.v1.pages
const [part,total]=process.argv.slice(2).map(Number)
for(const [i,page] of pages.entries()){
	if(total&&i%total!==part)continue
	const {width,height,v}=decodeGray('data/muscima-pp/images/'+page+'.png')
	const result=execFileSync(process.execPath,['integral/live/worker.js',width,height],{input:v,maxBuffer:64000000})
	const frames=result.toString().trim().split('\n').map(s=>JSON.parse(s))
	assert.equal(frames[0].name,'D5')
	assert.equal(frames.at(-1).name,'review')
	for(const [index,f] of frames.entries()){
		assert.equal(f.step,index+1)
		assert.equal(f.count,frames.length)
		if(!f.graph)continue
		const g=f.graph
		assert.deepEqual(f.values,[g.heads.length,g.stems.length,g.beams.length,g.bars.length,g.signs.length])
		for(const h of g.heads)assert(Array.isArray(h.stems)&&[h.x,h.y].every(Number.isFinite))
		for(const b of [...g.bars,...g.stems,...g.beams]){
			if(b.paths)assert(b.paths.length&&b.paths.every(path=>path.length&&path.every(p=>p.every(Number.isFinite))))
			else assert([b.x1,b.y1,b.x2,b.y2].every(Number.isFinite))
		}
	}
	console.log(page,frames.length,frames.at(-1).values.join('/'))
}
