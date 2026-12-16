'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('flag-loop-pair')
let hooks=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	g.edges.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	r.stems.reverse()
	r.heads.reverse()
	assert.deepEqual(run(),base)
	for(const p of base){
		hooks++
		const reject=()=>assert(!run().some(t=>t.root===p.root))
		const change=(x,y,expected)=>{
			const k=y*im.width+x,v=im.v[k]
			assert.equal(Boolean(v),expected)
			im.v[k]=v?0:1
			reject()
			im.v[k]=v
			cuts++
		}
		for(const id of p.edges){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			change(x,y,true)
		}
		r.symbols.push({edges:[p.arm]})
		reject()
		r.symbols.pop()
		r.symbols.push({lineIds:[p.primary]})
		reject()
		r.symbols.pop()
		const links=r.links.headStem
		for(const id of [p.stem,p.peer]){
			r.links.headStem=links.filter(t=>t.stemId!==id)
			reject()
			r.links.headStem=links
			r.links.beamStem.push({stemId:id,beamId:p.primary})
			reject()
			r.links.beamStem.pop()
		}
		const flag=r.signals[p.slot]
		r.signals.splice(p.slot,1)
		reject()
		r.signals.splice(p.slot,0,flag)
	}
	assert.deepEqual(run(),base)
}
assert(hooks&&cuts)
console.log({hooks,cuts})
