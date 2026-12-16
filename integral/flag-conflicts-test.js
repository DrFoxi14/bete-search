'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('flag-conflicts')
let conflicts=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		conflicts++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
		}
		for(const id of new Set([...p.shaft,...p.carriers,...p.support||[],...p.assigned||p.flag])){
			const e=g.edges.find(t=>t.id===id)
			cut(e.points[Math.floor(e.points.length/2)])
		}
		if(p.mass!=null){
			const [y,x]=g.masses[p.mass].runs[0]
			cut([x,y])
		}
		for(const kind of ['beamStem','headStem']){
			const old=r.links[kind]
			for(const i of p.group){
				r.links[kind]=old.filter(t=>t.stemId!==i)
				reject()
			}
			r.links[kind]=old
		}
		const saved=r.beamGroups
		r.beamGroups=saved.filter(q=>!q.includes(p.stem))
		reject()
		r.beamGroups=saved
	}
	g.edges.reverse()
	for(const e of g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	r.stems.reverse()
	assert.deepEqual(run(),base)
}
assert(conflicts&&cuts)
console.log({conflicts,cuts})
