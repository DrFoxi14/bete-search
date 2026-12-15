'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {signs,cycle}=require('./accidental-cycle')
const {associate}=require('./accidental-order')
const graph=pairs=>pairs.map(([a,b],id)=>({a,b,id}))
assert(!cycle(graph([[0,1],[1,2]])))
assert(!cycle(graph([[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3]])))
assert.deepEqual(cycle(graph([[0,1],[1,2],[2,0],[0,3],[1,4]])).roots,[0,1])
let signCount=0,linkCount=0
for(const page of pages){
	const ctx=index(require('../data/int-results/integral-return/'+page+'.json'))
	const {r,g}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=signs(ctx,im),links=associate(ctx,base)
	signCount+=base.length
	linkCount+=links.length
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(signs(ctx,im),base)
	for(const t of base){
		const [x,y]=g.edges.find(e=>e.id===t.rim[0]).points[0]
		const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
		im.v[k]=0
		assert(!signs(ctx,im).some(s=>s.symbol===t.symbol))
		im.v[k]=saved
	}
	for(const l of links){
		const reject=()=>assert(!associate(ctx,base).some(t=>t.symbol===l.symbol))
		if(l.contact){
			const sign=base.find(t=>t.symbol===l.symbol)
			const prior=sign.contacts
			sign.contacts=[]
			reject()
			sign.contacts=prior
		}
		const h=r.heads.find(t=>t.id===l.head)
		r.heads.push({...h,id:-1})
		reject()
		r.heads.pop()
		r.barlines.push({staves:[l.staff],U:h.x*r.frame.d[0]+h.y*r.frame.d[1]})
		reject()
		r.barlines.pop()
		const bars=r.barlines,beams=r.beams
		r.barlines=[]
		r.beams=[]
		reject()
		r.barlines=bars
		r.beams=beams
	}
	// Quarter-turn in graph space about the origin. Staff-frame coordinates
	// and barline abscissae are invariant under this simultaneous rotation.
	for(const p of [...r.heads,...g.nodes]){
		const x=p.x
		p.x=-p.y
		p.y=x
	}
	for(const s of r.stems)for(const key of ['headPoint','freePoint']){
		if(s[key])s[key]=[-s[key][1],s[key][0]]
	}
	for(const key of ['d','n']){
		const [x,y]=r.frame[key]
		r.frame[key]=[-y,x]
	}
	assert.deepEqual(associate(ctx,base),links)
}
assert(signCount&&linkCount)
console.log('accidental OK',{signCount,linkCount})
