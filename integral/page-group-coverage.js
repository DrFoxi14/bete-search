'use strict'
// Structural coverage only. No duration, pitch, voice or metre is certified.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const {pixels}=require('./gap-mass')
const contacts=process.argv.includes('--contacts')
const continued=contacts||process.argv.includes('--continuations')
const review=continued||process.argv.includes('--review')
const stages=contacts?['chord-continuations','chord-contacts']:continued?['island-signs','chord-continuations']:review?['gap-dot','island-signs']:['shaft-turn','row-contact']
const reports=[]
const classes={becar:'accidentalNatural',diez:'accidentalSharp',bemol:'accidentalFlat','dublu-diez':'accidentalDoubleSharp'}
function indexSigns(r,g,trace,marks){
	const heads=new Map(trace.heads),links=new Map()
	for(const q of r.links.accidentalHead){
		const s=r.symbols.find(s=>s.id===q.symbol)
		const body=[...s.edges.flatMap(i=>g.edges[i].points),...(s.masses||[]).flatMap(i=>pixels(g.masses[i]))]
		const hits=marks.filter(t=>body.some(([x,y])=>maskAt(t,Math.round(x),Math.round(y))))
		const head=heads.get(q.head)
		if(!links.has(head))links.set(head,[])
		links.get(head).push({mark:hits.length===1?hits[0].id:null,cls:classes[s.kind]})
	}
	return links
}
function boundary(c,r,trace){
	const S=new Map(trace.stems),B=new Map(trace.beams)
	const stems=r.stems.filter(s=>c.stems.includes(S.get(s.id)))
	const beams=r.beams.filter(b=>B.get(b.id)?.some(j=>c.beams.includes(j)))
	const extraStem=beams.some(b=>b.stems.some(i=>!c.stems.includes(S.get(i))))
	const beamMultiplicity=beams.length!==c.beams.length||beams.some(b=>B.get(b.id).length!==1)
	const extraBeam=stems.some(s=>s.beams.some(i=>!B.get(i)?.some(j=>c.beams.includes(j))))
	const conflicts=stems.flatMap(s=>{
		const expected=c.sb.filter(([i])=>i===S.get(s.id)).map(([,b])=>b)
		if(expected.length===s.beamCount&&expected.length===s.beams.length&&
			s.beams.every(i=>B.get(i)?.some(j=>expected.includes(j))))return []
		return [{stem:s.id,expected,beams:s.beams,count:s.beamCount}]
	})
	return {extraStem,beamMultiplicity,extraBeam,conflicts}
}
function check(page,stage,refs,nodes,byId,useInkPaths){
	const dir='data/int-results/integral-'+(review?'':'pen-')+stage,trace={}
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const e=evalPage(page,dir,trace,{useInkPaths})
	const marks=nodes.filter(n=>n.cls.startsWith('accidental'))
	const links=indexSigns(r,g,trace,marks)
	return refs.map(c=>{
		const verified=status(c,r,{trace,e})
		const missing=Object.keys(c).filter(k=>['heads','stems','beams','hs','sb'].includes(k)&&c[k].length!==verified[k].length)
		let signs=0,all=true,typed=true
		for(const id of c.heads){
			const expected=byId.get(id).out.filter(i=>byId.get(i).cls.startsWith('accidental'))
			const actual=links.get(id)||[]
			signs+=expected.length
			if(expected.length!==actual.length||expected.some(i=>actual.filter(t=>t.mark===i).length!==1))all=false
			if(expected.some(i=>!actual.some(t=>t.mark===i&&t.cls===byId.get(i).cls)))typed=false
		}
		return {beams:c.beams,heads:c.heads,structure:verified.complete,missing,signs,
			boundary:!verified.complete&&!missing.length?boundary(c,r,trace):null,
			linked:verified.complete&&all,typed:verified.complete&&all&&typed}
	})
}
for(const page of pages){
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const refs=connected(byId,nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(n=>({head:n.id})))
	for(const useInkPaths of [false,true]){
		const [before,after]=stages.map(stage=>check(page,stage,refs,nodes,byId,useInkPaths))
		for(const [i,t] of before.entries())for(const k of ['structure','linked','typed']){
			if(t[k])assert(after[i][k],page+'/'+k+'/'+t.beams)
		}
		reports.push({page,useInkPaths,before,after})
	}
}
assert.equal(reports.length,30)
for(const mode of [false,true])for(const stage of ['before','after']){
	const a=reports.filter(t=>t.useInkPaths===mode).flatMap(t=>t[stage])
	const signed=a.filter(t=>t.signs)
	const count=(xs,k)=>xs.filter(t=>t[k]).length
	console.log({mode,stage,total:a.length,complete:count(a,'structure'),signed:signed.length,
		signedComplete:count(signed,'structure'),signedLinked:count(signed,'linked'),signedTyped:count(signed,'typed')})
}
fs.writeFileSync('data/int-results/page-group-coverage'+(contacts?'-contacts':continued?'-continuations':review?'-review':'')+'.json',JSON.stringify({stages,reports}))
