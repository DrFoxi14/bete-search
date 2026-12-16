'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-union')
let cuts=0,groups=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		groups++
		const reject=()=>assert(!run().some(t=>t.line===p.line))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		for(const id of p.edges){
			const pts=g.edges.find(e=>e.id===id).points
			cut(pts[Math.floor(pts.length/2)])
		}
		if(p.owner.kind==='masă'){
			const [y,x]=g.masses[p.owner.id].runs[0]
			cut([x,y])
		}
		const u=r.unexplained.find(t=>t.kind===p.owner.kind&&t.id===p.owner.id)
		const contacts=u.stemContacts
		u.stemContacts=[]
		reject()
		u.stemContacts=contacts
		r.signals.push({competingBeams:p.beams})
		reject()
		r.signals.pop()
		const link=r.links.beamStem.find(t=>p.beams.includes(t.beamId))
		r.links.beamStem.push(link)
		reject()
		r.links.beamStem.pop()
		assert.deepEqual(run(),base)
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	r.beams.reverse()
	r.stems.reverse()
	r.unexplained.reverse()
	assert.deepEqual(run(),base)
}
assert(cuts&&groups)
console.log({cuts,groups})
