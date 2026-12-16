'use strict'
const {solve:beams}=require('./beam-domains')
const {solveCounts:dots}=require('./augmentation')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const allowed=new Set(['competing-count','grindă-ambiguă','detached-head','contact-prin-gol'])
// The head assignment and component boundary are assumptions, not facts.
// Never mix per-stem marginals from incompatible whole-beam choices.
function joint(r,g,target=null){
	if(!g.issues.length||g.issues.some(i=>!allowed.has(i)))return null
	return solveGraph(r,g,target)
}
function solveGraph(r,g,target){
	const sites=sorted(g.members).map(id=>{
		const s=r.stems.find(t=>t.id===id)
		const counts=sorted([s.beamCount,...(s.alternatives||[]).filter(a=>a.source!=='steag').map(a=>a.beamCount)].filter(n=>Number.isSafeInteger(n)&&n>=0))
		const heads=sorted(s.heads)
		const requiresFull=heads.filter(i=>{
			const h=r.heads.find(q=>q.id===i)
			return h.hollow!==false||h.alternatives?.some(a=>a.fill!==undefined)
		})
		return {id,heads,counts,requiresFull}
	})
	const bars=r.beams.filter(b=>b.stems.some(i=>g.members.includes(i))).map(b=>({id:b.id,stems:sorted(b.stems)})).sort((a,b)=>a.id-b.id)
	const base={members:sites.map(s=>s.id),sites,bars,issues:g.issues,warnings:g.warnings,target,duration:null,
		openEvidence:['unseen-dots','alternative-segmentation'],
		assumptions:['fixed-head-ownership','connected-group','whole-beam-contacts','listed-counts','full-heads','complete-dot-proposals','one-voice','no-tuplets']}
	const blocked=reason=>({...base,status:'blocked',reason,branches:[],events:[]})
	if(sites.length<2||sites.some(s=>!s.counts.length))return blocked('missing-domain')
	const domain=beams(sites,bars)
	if(!domain.solutions.length)return blocked('no-connected-reading')
	const branches=[]
	for(const q of domain.solutions){
		const events=sites.map(({id,heads,requiresFull},i)=>({stem:id,heads,requiresFull,count:q.counts[i]}))
		const result=dots(events,r.signals,target)
		if(result.reason==='incompatible-span')continue
		if(result.reason)return blocked(result.reason)
		branches.push({...q,events:result.events,totals:result.totals})
	}
	if(!branches.length)return blocked('incompatible-span')
	const events=sites.map(({id,heads,requiresFull},i)=>{
		const options=new Map()
		for(const q of branches)for(const o of q.events[i].options){
			const count=q.counts[i]
			options.set(count+'/'+o.dots,{count,...o})
		}
		return {stem:id,heads,requiresFull,duration:null,options:[...options.values()].sort((a,b)=>a.count-b.count||a.dots-b.dots)}
	})
	return {...base,status:'conditional',branches,events}
}
function underFull(r,g,full,target=null){
	const observed=sorted(r.heads.filter(h=>h.hollow===true&&h.stems.some(i=>g.members.includes(i))).map(h=>h.id))
	if(!observed.length||observed.join()!==sorted(full).join()||!g.issues.includes('hollow-with-beam'))return null
	if(g.issues.some(i=>!allowed.has(i)&&i!=='hollow-with-beam'&&i!=='contradicție-umplere'))return null
	const reading=solveGraph(r,g,target)
	reading.assumptions.push('reinterpret-hollow-observations')
	reading.openEvidence.push('contradictory-fill')
	reading.requiredFull=observed
	return reading
}
module.exports={joint,underFull}
