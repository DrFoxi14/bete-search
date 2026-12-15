'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {chords,boundaries,ledgerArms}=require('./through-row')
let tested=0,bars=0,ledgers=0
for(const page of pages){
	const input=require('../data/int-results/integral-row-bridge/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=chords(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	const ctx=index(input)
	assert.deepEqual(chords(ctx,im),base)
	function interrupt([x,y],reject){
		const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
		assert(saved)
		im.v[k]=0
		reject()
		im.v[k]=saved
	}
	for(const c of base){
		const reject=()=>assert(!chords(ctx,im).some(t=>t.beam===c.beam))
		const row=r.staves.find(s=>s.id===c.staff).rows[c.row]
		row.lineIds.push(c.line)
		reject()
		row.lineIds.pop()
		const s=r.stems.find(s=>s.id===c.anchor)
		const point=s.freePoint
		delete s.freePoint
		reject()
		s.freePoint=point
		for(const i of [c.hook,c.beamLine,c.partner.line,c.first.line,c.second.line]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		const mass=g.masses.find(m=>m.id===c.mass)
		const [[y,x]]=mass.runs
		interrupt([x,y],reject)
		const ids=[...c.partner.route,...c.passes.flatMap(p=>p.route),
			...[c.beamLine,c.hook,c.line].flatMap(i=>ctx.edges.get(i).map(e=>e.id))]
		for(const i of ids)interrupt(g.edges.find(e=>e.id===i).points[0],reject)
		for(const fan of [c.first,c.second]){
			const arms=ledgerArms(ctx,c,fan,im)
			if(!arms)continue
			for(const id of arms)interrupt(g.edges.find(e=>e.id===id).points[0],()=>assert(!ledgerArms(ctx,c,fan,im)))
			ledgers++
		}
		const hook=ctx.raw.get(c.hook)
		const saved=hook.points
		hook.points=ctx.edges.get(c.hook).flatMap(e=>e.points)
		reject()
		hook.points=saved
		assert.deepEqual(chords(ctx,im),base)
		tested++
	}
	const after=index(require('../data/int-results/integral-through-row/'+page+'.json'))
	for(const b of after.r.barlines.filter(t=>t.proof?.marks)){
		after.r.barlines=after.r.barlines.filter(t=>t!==b)
		after.used.delete(b.lineId)
		const matches=()=>boundaries(after,im).some(t=>t.line===b.lineId)
		assert(matches())
		for(const id of b.proof.route)interrupt(after.g.edges.find(e=>e.id===id).points[0],()=>assert(!matches()))
		after.used.add(b.lineId)
		assert(!matches())
		bars++
	}
}
assert(tested&&bars&&ledgers)
console.log({tested,bars,ledgers})
