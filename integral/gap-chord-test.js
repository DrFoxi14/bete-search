'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('gap-chord')
let joins=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		joins++
		const reject=()=>assert(!run().some(t=>t.keep===p.keep))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
		}
		for(const id of p.route){
			const e=g.edges.find(t=>t.id===id)
			cut(e.points[Math.floor(e.points.length/2)])
		}
		for(const i of p.masses){
			const [y,x]=g.masses[i].runs[0]
			cut([x,y])
		}
		r.links.beamStem.push({stemId:p.keep})
		reject()
		r.links.beamStem.pop()
		const old=r.links.headStem
		r.links.headStem=old.filter(q=>q.stemId!==p.drop)
		reject()
		r.links.headStem=old
	}
	g.edges.reverse()
	for(const e of g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	r.stems.reverse()
	assert.deepEqual(run(),base)
}
assert(joins&&cuts)
console.log({joins,cuts})
