'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {groups,ledger}=require('./row-bridge')
let tested=0
for(const page of pages){
	const ctx=index(require('../data/int-results/integral-row-return/'+page+'.json'))
	const {g,r}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=groups(ctx,im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(groups(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!groups(ctx,im).some(t=>t.carrier===c.carrier))
		function interrupt([x,y]){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const id of [...c.route,...c.arc,...c.tips,...c.sides,c.arm,c.port,...ctx.edges.get(c.carrier).map(e=>e.id)]){
			interrupt(g.edges.find(e=>e.id===id).points[0])
		}
		const m=g.masses.find(m=>m.id===c.mass)
		const [[y,x]]=m.runs
		interrupt([x,y])
		g.masses.push({...m,id:-1})
		reject()
		g.masses.pop()
		for(const i of [c.line,c.outer,c.extension,c.witness]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		const s=r.stems.find(s=>s.id===c.peers[0]),p=s.freePoint
		delete s.freePoint
		reject()
		s.freePoint=p
		assert(ledger(ctx,c))
		const lane=ctx.rows.get(c.lane)
		ctx.rows.set(c.lane,ctx.rows.get(c.carrier))
		assert(!ledger(ctx,c))
		reject()
		ctx.rows.set(c.lane,lane)
		assert.deepEqual(groups(ctx,im),base)
		tested++
	}
}
assert(tested>0)
console.log('Verified staff bridges',tested)
