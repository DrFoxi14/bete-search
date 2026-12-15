'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {levels}=require('./beam-levels')
let split=false,fragment=false
for(const page of pages){
	const input=require('../data/int-results/integral-terminal/'+page+'.json')
	const {r,g,edges}=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>levels(index(input),im)
	const before=run()
	for(const b of r.beams)b.lineIds.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(run(),before)
	for(const c of before){
		const bar=r.beams.find(b=>b.id===c.beam)
		split||=bar.stems.length!==c.stems.length
		fragment||=c.tracks.some(t=>t.length>1)
		const reject=()=>assert(!run().some(t=>t.beam===c.beam))
		const stem=r.stems.find(s=>s.id===c.stems[0])
		const alternatives=stem.alternatives
		stem.alternatives=[{beamCount:stem.beams.length}]
		reject()
		stem.alternatives=alternatives
		for(const line of c.tracks.flat()){
			const [x,y]=edges.get(line)[0].points[0]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=saved
			r.beams.push({lineIds:[line]})
			reject()
			r.beams.pop()
		}
		assert.deepEqual(run(),before)
	}
}
assert(split&&fragment)
console.log('levels OK')
