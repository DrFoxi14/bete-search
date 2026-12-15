'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {headers}=require('./header-order')
const {fragments}=require('./key-fragments')
const one={staff:0,marks:[{rows:[1],bands:[1,2]}]}
const peer={...one,staff:1}
assert.deepEqual(fragments([one]),[])
assert.deepEqual(fragments([one,one]),[])
assert.equal(fragments([one,peer]).length,2)
assert.deepEqual(fragments([one,{...peer,clef:{kind:'cheie-sol'}}]),[])
assert.deepEqual(fragments([one,{...peer,marks:[{rows:[],bands:[1,2]}]}]),[])
assert.deepEqual(fragments([one,{...peer,marks:[...peer.marks,{bands:[1]}]}]),[])
assert.equal(fragments([{...one,marks:[...one.marks,{bands:[3]}]}]).length,1)
let tested=0
for(const page of pages){
	const ctx=index(require('../data/int-results/integral-accidental/'+page+'.json'))
	const {r,g}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=headers(ctx,im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(headers(ctx,im),base)
	for(const h of base){
		for(const t of h.marks){
			const reject=()=>assert(!headers(ctx,im).some(p=>p.marks.some(m=>m.symbol===t.symbol)))
			const [x,y]=g.edges.find(e=>e.id===t.rim[0]).points[0]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=saved
			r.links.accidentalHead.push({symbol:t.symbol})
			reject()
			r.links.accidentalHead.pop()
			const p=g.nodes[g.edges.find(e=>e.id===t.rim[0]).a]
			r.heads.push({staff:h.staff,x:p.x,y:p.y})
			reject()
			r.heads.pop()
			r.barlines.push({staves:[h.staff],U:t.right})
			reject()
			r.barlines.pop()
			tested++
		}
	}
}
assert(tested>0)
console.log('Tested header marks',tested)
