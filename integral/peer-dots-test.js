'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('peer-dots')
let pairs=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		pairs++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
		}
		for(const link of [p,p.peer]){
			const [y,x]=g.masses[link.mass].runs[0]
			cut([x,y])
			r.signals.push({items:[{kind:'masă',id:link.mass}]})
			reject()
			r.signals.pop()
			for(const field of ['beamStem','headStem']){
				const old=r.links[field]
				r.links[field]=old.filter(t=>t.stemId!==link.stem)
				reject()
				r.links[field]=old
			}
		}
		const saved=r.signals
		r.signals=saved.filter(t=>t.kind!=='punct-ambiguu'||!t.heads.includes(p.peer.head))
		reject()
		r.signals=saved
	}
	g.edges.reverse()
	for(const e of g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	r.stems.reverse()
	r.heads.reverse()
	assert.deepEqual(run(),base)
}
assert(pairs&&cuts)
console.log({pairs,cuts})
