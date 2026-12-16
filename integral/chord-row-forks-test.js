'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('chord-row-forks')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	g.edges.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	r.stems.reverse()
	for(const l of input.res.lines)l.points.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const p=c.proof
		assert.equal(base.filter(t=>t.stem===c.stem).length,2)
		const reject=()=>assert(!run().some(t=>t.stem===c.stem))
		function cut([x,y]){
			const i=Math.round(y)*im.width+Math.round(x),saved=im.v[i]
			assert(saved)
			im.v[i]=0
			reject()
			im.v[i]=saved
			cuts++
		}
		for(const id of [...p.edges,...p.support,...p.shaft]){
			const e=g.edges.find(t=>t.id===id)
			cut(e.points[Math.floor(e.points.length/2)])
			if(!p.edges.includes(id))continue
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const v of p.tips)cut(g.nodes[v].pixels[0])
		const stem=r.stems.find(s=>s.id===c.stem)
		r.stems.push({...stem,id:1+Math.max(...r.stems.map(s=>s.id))})
		const duplicate=r.stems.at(-1)
		const h=r.heads.find(t=>t.id===stem.heads[0])
		const peer={...h,id:1+Math.max(...r.heads.map(t=>t.id)),stems:[duplicate.id]}
		r.heads.push(peer)
		duplicate.heads=[peer.id]
		reject()
		r.heads.pop()
		r.stems.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
