'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {chords}=require('./bar-chords')
const {dots}=require('./chord-dots')
let tested=0,marks=0
for(const page of pages){
	const input=require('../data/int-results/integral-through-row/'+page+'.json')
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
		const reject=()=>assert(!chords(ctx,im).some(t=>t.bar===c.bar))
		const ids=[...c.parts.flatMap(p=>p.route),...c.bridge,c.hook.edge,
			...c.parts.flatMap(p=>p.heads.flatMap(h=>ctx.edges.get(h.line).map(e=>e.id)))]
		for(const id of new Set(ids))interrupt(g.edges.find(e=>e.id===id).points[0],reject)
		for(const line of [c.beam,c.second.line,c.hook.line,...c.parts.flatMap(p=>p.heads.map(h=>h.line))]){
			ctx.used.add(line)
			reject()
			ctx.used.delete(line)
		}
		r.columns.push({between:[null,c.bar]})
		reject()
		r.columns.pop()
		assert.deepEqual(chords(ctx,im),base)
		tested++
	}
	const after=index(require('../data/int-results/integral-bar-chords/'+page+'.json'))
	const active=after.r.signals.filter(a=>a.kind==='punct-ambiguu'&&a.proof?.links)
	assert.deepEqual(dots(after,im),[])
	after.r.signals=after.r.signals.filter(a=>!active.includes(a))
	assert.deepEqual(dots(after,im),active.map(a=>a.proof))
	for(const {proof:c} of active){
		const reject=()=>assert(!dots(after,im).some(t=>t.stem===c.stem))
		for(const t of c.links){
			const m=after.g.masses.find(m=>m.id===t.mass)
			const [[y,x]]=m.runs
			interrupt([x,y],reject)
			after.g.masses.push({...m,id:-1})
			reject()
			after.g.masses.pop()
			after.r.signals.push({kind:'claimed',items:[{kind:'masă',id:t.mass}]})
			reject()
			after.r.signals.pop()
			const U=m.x*after.r.frame.d[0]+m.y*after.r.frame.d[1]
			after.r.barlines.push({U,staves:[c.staff]})
			reject()
			after.r.barlines.pop()
			marks++
		}
		assert.deepEqual(dots(after,im),active.map(a=>a.proof))
	}
}
assert(tested&&marks)
console.log({tested,marks})
