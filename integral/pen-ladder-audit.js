'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const stage=['pen-quarter-fork','pen-group-review','pen-flag-pair','pen-beam-end','pen-row-events','pen-flag-review','pen-beam-profile','pen-page-profile','pen-rest-row','pen-bar-reach','pen-flag-row-loop','pen-flag-shared-row','pen-flag-cell','pen-flag-chain','pen-row-dot','pen-flag-pocket','pen-ring-dot','pen-twin-face','pen-rim-shaft','pen-mass-fill','pen-mass-ring','pen-ledger-ring','pen-space-ring','pen-bar-choice','pen-flag-incidence','pen-flag-eye','pen-flag-tail','pen-beam-rungs','pen-inner-arm','pen-double-track','pen-shared-voices','pen-beam-ring','pen-mass-pivot'].find(k=>process.argv.includes('--'+k))
const openCell=process.argv.includes('--pen-open-cell')
const useInkPaths=process.argv.includes('--pen-shaft-path')||(stage||openCell)&&!process.argv.includes('--chord')
const dir='data/int-results/integral-'+(stage||(openCell?'pen-open-cell':useInkPaths?'pen-shaft-path':process.argv.includes('--pen-tip-carrier')?'pen-tip-carrier':process.argv.includes('--pen-flag-fork')?'pen-flag-fork':process.argv.includes('--pen-flag-return')?'pen-flag-return':'pen-rest-walk'))
const rows=[],totals={}
assert.equal(pages.length,15)
for(const page of pages){
	const trace={flagLinks:[]},e=evalPage(page,dir,trace,{useInkPaths})
	const r=JSON.parse(fs.readFileSync(dir+'/'+page+'.json')).relations
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems),beams=new Map(trace.beams)
	const owners=new Map()
	const out=(n,re)=>n.out.filter(i=>re.test(byId.get(i)?.cls))
	for(const n of nodes.filter(n=>/^notehead/.test(n.cls))){
		for(const i of out(n,/^(stem|beam|flag.*)$/)){
			if(!owners.has(i))owners.set(i,[])
			owners.get(i).push(n)
		}
	}
	const matched=new Set(heads.values()), shafts=new Set(stems.values())
	const links=r.links.headStem.map(l=>[heads.get(l.headId),l.stemId])
	const candidates=h=>links.filter(([id,s])=>id===h.id&&stems.get(s)===out(h,/^stem$/)[0]).map(t=>t[1])
	function record(kind,hs,extra,connected){
		const ss=hs.map(h=>out(h,/^stem$/)[0])
		const arms=hs.map(candidates)
		const missing=[]
		if(!hs.every(h=>matched.has(h.id)))missing.push('head')
		if(!ss.every(s=>shafts.has(s)))missing.push('stem')
		if(!missing.length&&arms.some(a=>!a.length))missing.push('link')
		if(!missing.length&&connected&&!connected(arms))missing.push(kind==='pair'?'beam':'flag')
		const key=missing.join('+')||'linked'
		const t=totals[kind]??={total:0,linked:0}
		t.total++
		t[key]=(t[key]||0)+1
		rows.push({page,kind,heads:hs.map(h=>h.id),stems:ss,extra,missing})
	}
	for(const h of nodes.filter(n=>/^notehead(Full|Half)$/.test(n.cls))){
		const ss=out(h,/^stem$/),bs=out(h,/^beam$/),fl=out(h,/^flag/)
		if(ss.length!==1||owners.get(ss[0]).length!==1||bs.length)continue
		if(!fl.length)record(h.cls,[h])
		else if(h.cls==='noteheadFull'&&fl.length===1&&/^flag8th/.test(byId.get(fl[0]).cls))
			record('flag',[h],fl[0],([a])=>trace.flagLinks.some(([s,f,k])=>a.includes(s)&&f===fl[0]&&k===1))
	}
	for(const b of nodes.filter(n=>n.cls==='beam')){
		const hs=owners.get(b.id)||[]
		if(hs.length!==2||!hs.every(h=>h.cls==='noteheadFull'&&out(h,/^beam$/).length===1&&!out(h,/^flag/).length&&
			out(h,/^stem$/).length===1&&owners.get(out(h,/^stem$/)[0]).length===1))continue
		record('pair',hs,b.id,arms=>r.beams.some(q=>beams.get(q.id)?.includes(b.id)&&arms.every(a=>a.some(s=>q.stems.includes(s)))))
	}
	assert.equal(trace.flagLinks.length,e.flags.tp)
}
console.table(totals)
fs.writeFileSync(dir+(process.argv.includes('--chord')?'/ladder-chord.json':'/ladder.json'),JSON.stringify({totals,rows},null,2))
