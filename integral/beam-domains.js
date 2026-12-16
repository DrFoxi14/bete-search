'use strict'
const sorted=xs=>[...new Set(xs)].sort((a,b)=>a-b)
const byId=(a,b)=>a.id-b.id
const base=count=>'1/'+(1n<<BigInt(count))

// A variable represents a whole beam, with its supplied set of contacts.
// The state retains the incidence counts and the connected partition.
// Coalesce equivalent prefixes without losing the number of witnesses.
function solve(stems,beams,required=[]){
	const sites=[...stems].sort(byId),bars=[...beams].sort(byId)
	const ids=sites.map(s=>s.id),n=ids.length
	if(n<2||new Set(ids).size!==n||new Set(bars.map(b=>b.id)).size!==bars.length)throw Error('Invalid group')
	const mandatory=new Set(required)
	if(required.some(i=>!bars.some(b=>b.id===i)))throw Error('Missing required beam')
	const domains=sites.map(s=>sorted(s.counts))
	if(domains.some(a=>!a.length||a.some(k=>!Number.isSafeInteger(k)||k<0)))throw Error('Invalid count')
	const contacts=bars.map(b=>b.stems.map(i=>ids.indexOf(i)))
	if(contacts.some(a=>!a.length||a.includes(-1)||new Set(a).size!==a.length))throw Error('Invalid contact')
	const remaining=ids.map(i=>bars.filter(b=>b.stems.includes(i)).length)
	let states=[{counts:ids.map(()=>0),parts:ids.map((_,i)=>i),ways:1n,all:0n,any:0n}]
	for(const [j,owners] of contacts.entries()){
		for(const i of owners)remaining[i]--
		const next=new Map(),choices=mandatory.has(bars[j].id)?[true]:[false,true]
		for(const state of states)for(const take of choices){
			const counts=state.counts.slice()
			if(take)for(const i of owners)counts[i]++
			if(counts.some((v,i)=>!domains[i].some(k=>k>=v&&k<=v+remaining[i])))continue
			const labels=new Set(owners.map(i=>state.parts[i])),first=Math.min(...labels)
			const parts=take?state.parts.map(v=>labels.has(v)?first:v):state.parts
			const key=counts.join(',')+'/'+parts.join(','),bit=take?1n<<BigInt(j):0n
			const prev=next.get(key)
			if(prev){
				prev.ways+=state.ways
				prev.all&=state.all|bit
				prev.any|=state.any|bit
			}else next.set(key,{counts,parts,ways:state.ways,all:state.all|bit,any:state.any|bit})
		}
		states=[...next.values()]
	}
	const decode=mask=>bars.filter((_,i)=>mask&(1n<<BigInt(i))).map(b=>b.id)
	const solutions=states.filter(q=>q.parts.every(i=>i===0)).map(q=>({
		counts:q.counts,ways:String(q.ways),required:decode(q.all),possible:decode(q.any)
	}))
	const events=sites.map((s,i)=>{
		const counts=sorted(solutions.map(t=>t.counts[i]))
		return {stem:s.id,counts,unsupported:domains[i].filter(k=>!counts.includes(k)),
			baseQuarter:counts.length===1?base(counts[0]):null,duration:null}
	})
	return {members:ids,solutions,events,ways:String(solutions.reduce((k,q)=>k+BigInt(q.ways),0n))}
}

// Only use groups that have already passed the structural checks in
// projection. A different segmentation can give other count vectors.
function domains(r,groups,proofs){
	const out=[]
	for(const g of groups){
		if(g.issues.length!==1||g.issues[0]!=='competing-count')continue
		const stems=r.stems.filter(s=>g.members.includes(s.id)).sort(byId)
		const beams=r.beams.filter(b=>b.stems.some(i=>g.members.includes(i)))
		const sites=stems.map(s=>({id:s.id,counts:[s.beamCount,...(s.alternatives||[]).filter(a=>a.beamCount!=null).map(a=>a.beamCount)]}))
		const paths=proofs?.filter(p=>beams.some(b=>b.id===p.beam))
		const solved=solve(sites,beams,paths?.map(p=>p.beam))
		for(const [i,t] of solved.events.entries()){
			t.heads=sorted(stems[i].heads)
			t.requiresFull=t.heads.filter(id=>{
				const h=r.heads.find(q=>q.id===id)
				return h.hollow!==false||h.alternatives?.some(a=>a.fill!==undefined)
			})
		}
		const assumptions=['fixed-head-ownership','whole-beam-contacts','connected-group','full-heads']
		if(paths?.length)assumptions.push('cover-exclusive-port-paths')
		out.push({...solved,...(paths?{paths}:{}),status:solved.solutions.length?'conditional':'contradiction',
			assumptions,
			warnings:g.warnings,beams:beams.map(b=>({id:b.id,stems:sorted(b.stems)})).sort(byId)})
	}
	return out
}
module.exports={solve,domains}
