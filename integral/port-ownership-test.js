'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('port-ownership')
let conflicts=0,cuts=0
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
		conflicts++
		const reject=()=>assert(!run().some(t=>t.drop===p.drop))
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
		r.symbols.push({masses:[p.mass]})
		reject()
		r.symbols.pop()
		r.signals.push({kind:'punct-ambiguu',heads:[p.drop]})
		reject()
		r.signals.pop()
		for(const field of ['headStem','beamStem']){
			const old=r.links[field]
			for(const link of old.filter(t=>t.stemId===p.stem)){
				r.links[field]=old.filter(t=>t!==link)
				reject()
			}
			r.links[field]=old
		}
	}
	assert.deepEqual(run(),base)
}
assert(conflicts&&cuts)
console.log({conflicts,cuts})
