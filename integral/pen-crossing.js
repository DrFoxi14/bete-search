'use strict'
const {beamPath}=require('./pen-beam-path')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
const same=(a,b)=>a.length===b.length&&a.every(k=>b.includes(k))

// A short reading closes on a leaf. Its rival proceeds through a
// separate through-pair at a shaft. Both share the tip-to-tip edge.
function candidates({res,relations:r},m,im){
	const g=res.graph,{edges,at}=primitives(res),out=[]
	const stems=new Map(r.stems.map(s=>[s.id,s]))
	const owns=(e,id)=>edges.get(e.id).includes(id)
	for(const b of r.beams){
		if(b.stems.length!==3||b.hypothesis||!b.strokes)continue
		const ss=b.stems.map(i=>stems.get(i))
		if(ss.some(s=>!s.heads.length||!same(s.beams,[b.id])))continue
		const group=only(r.beamGroups.filter(q=>q.some(i=>b.stems.includes(i))))
		if(!group||!same(group,b.stems))continue
		if(!same(r.links.beamStem.filter(t=>t.beamId===b.id).map(t=>t.stemId),b.stems))continue
		const options=[]
		for(const p of m.pairs){
			if(p.edges.length!==1)continue
			const e=g.edges[p.edges[0]],notes=p.notes.map(i=>m.notes[i])
			const owners=notes.map(n=>only(ss.filter(s=>s.lineIds.includes(n.line))))
			if(owners.includes(undefined)||owners[0]===owners[1]||notes[0].head===notes[1].head)continue
			if(!same(notes.map(n=>n.tip),[e.a,e.b])||e.a===e.b)continue
			const extra=ss.find(s=>!owners.includes(s))
			const carriers=b.lineIds.filter(k=>owns(e,k))
			if(carriers.length!==2)continue
			for(const tip of [e.a,e.b]){
				const port=g.nodes[tip].through.find(q=>q.includes(e.id))
				if(!port)continue
				const end=g.edges[port.find(k=>k!==e.id)]
				if(!end||g.nodes[other(end,tip)].degree!==1)continue
				const line=only(carriers.filter(k=>owns(end,k)))
				if(line===undefined)continue
				const rival=carriers.find(k=>k!==line)
				const arm=only(at.get(tip).filter(t=>t!==e&&owns(t,rival)))
				if(!arm)continue
				const v=other(arm,tip),through=g.nodes[v].through
				const across=through.find(q=>q.includes(arm.id)&&q.every(k=>owns(g.edges[k],rival)))
				const shaft=through.find(q=>extra.lineIds.some(k=>q.every(id=>owns(g.edges[id],k))))
				if(!across||!shaft||shaft.some(k=>across.includes(k)))continue
				const path=[e,end,...[...across,...shaft].map(i=>g.edges[i])]
				if(!supported(path,g.nodes,im)||notes.some(n=>!supported(n.edges.map(i=>g.edges[i]),g.nodes,im)))continue
				options.push({beam:b.id,extra:extra.id,line,rival,tip,edge:e.id,end:end.id,arm:arm.id,crossing:v,across,shaft,
					notes:notes.slice().sort((x,y)=>x.tip-y.tip)})
			}
		}
		if(options.length===1)out.push(options[0])
	}
	return out
}
function apply(r,p,res){
	const beam=r.beams.find(b=>b.id===p.beam),stem=r.stems.find(s=>s.id===p.extra)
	const heads=r.heads.filter(h=>stem.heads.includes(h.id))
	const group=r.beamGroups.find(t=>t.includes(stem.id))
	const link=r.links.beamStem.find(t=>t.beamId===beam.id&&t.stemId===stem.id)
	const prior=structuredClone({beam,stem,heads,group,link,incidences:[]})
	beam.stems=beam.stems.filter(id=>id!==stem.id)
	group.splice(group.indexOf(stem.id),1)
	r.links.beamStem=r.links.beamStem.filter(t=>t!==link)
	r.beams[r.beams.indexOf(beam)]=beamPath(res,beam.id,beam.stems,[p.edge,p.end],[p.line])
	stem.alternatives=[...(stem.alternatives||[]),{source:'pen-crossing',beamCount:stem.beamCount}]
	Object.assign(stem,{beams:[],beamCount:0,hypothesis:true})
	for(const h of heads)h.duration=null
	for(const [i,t] of r.signals.entries())if(t.incidence?.beams?.includes(p.beam)){
		prior.incidences.push({i,incidence:structuredClone(t.incidence)})
		t.incidence.beamStems=t.incidence.beamStems.filter(id=>id!==stem.id)
	}
	r.signals.push({kind:'grindă-ambiguă',source:'pen-crossing',proof:p,prior,hypothesis:true,
		stems:[stem.id],heads:heads.map(t=>t.id)})
}
module.exports={candidates,apply}
