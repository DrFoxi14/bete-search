'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir,source}=require('./score-source')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const counts={},add=k=>counts[k]=(counts[k]||0)+1
assert.equal(pages.length,15)
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(dir+page+'.'+k+'.json'))
	const {graph,events,intervals}=read('note-context'),voices=read('voices')
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const trace={}
	evalPage(page,source,trace,{useInkPaths:true})
	const H=new Map(trace.heads),S=new Map(trace.stems)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	assert.equal(graph.stems.length,r.stems.length)
	assert.equal(graph.heads.length,r.heads.length)
	for(const s of graph.stems){
		add('stems')
		if(s.seekHead)add('seekHead')
		if(s.conflicts.length)add('conflicts')
		if(s.heads.length>1)add('chordCandidates')
		for(const id of s.heads){
			assert(graph.heads.find(h=>h.id===id).stems.some(t=>t.id===s.id&&t.reciprocal))
			const h=byId.get(H.get(id)),stem=S.get(s.id)
			add(!h||stem==null?'unknown':h.out.includes(stem)?'linked':'wrong')
		}
	}
	const marks=nodes.filter(n=>/^(accidental|legerLine|augmentationDot)/.test(n.cls))
	function assess(kind,t,pts,re){
		const hits=marks.filter(n=>re.test(n.cls)&&pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
		for(const id of t.targets){
			const h=byId.get(H.get(id))
			add(kind+(!h||hits.length!==1?'Unknown':h.out.includes(hits[0].id)?'Match':'Mismatch'))
		}
	}
	const ink=t=>t.edges.flatMap(i=>g.edges[i].points)
	for(const t of graph.signs){
		const symbol=r.symbols.find(s=>s.id===t.id)
		if(!t.prior.length&&t.priority!=null)assess('priority',{targets:[t.priority]},ink(symbol),/^accidental/)
		assess(t.prior.length?'priorSign':'newSign',t,ink(symbol),/^accidental/)
	}
	for(const t of graph.lines.filter(t=>t.source==='isolated-path')){
		const stroke=r.unexplained.find(s=>s.kind==='trăsătură'&&s.id===t.id)
		if(t.priority!=null)assess('singleLine',t,ink(stroke),/^legerLine$/)
		assess('line',t,ink(stroke),/^legerLine$/)
	}
	for(const t of graph.dots)assess('dot',t,t.masses.map(i=>[g.masses[i].x,g.masses[i].y]),/^augmentationDot$/)
	for(const e of events)assert.equal(e.duration,null)
	for(const [i,t] of intervals.entries()){
		const sides=voices.systems[i].sides.map(j=>voices.sides[j])
		for(const q of t.requests){
			add('requests')
			assert.equal(sides.filter(s=>!s.options.some(o=>o.ticks===q.ticks)).length,1)
			assert(sides.some(s=>s.staff===q.staff&&!s.options.some(o=>o.ticks===q.ticks)))
		}
	}
}
console.log(counts)
