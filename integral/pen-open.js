'use strict'
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)

// A necessary condition for a common path is one connected component
// containing every port. Only count branches with independent ownership.
function examine(es,tips,anchors,circular=false){
	const adj=new Map()
	for(const e of es){
		for(const v of [e.a,e.b]){
			if(!adj.has(v))adj.set(v,new Set())
			adj.get(v).add(e.a+e.b-v)
		}
	}
	const parts=[],pending=new Set(adj.keys())
	for(const v of pending){
		const nodes=new Set([v])
		for(const w of nodes){
			pending.delete(w)
			for(const j of adj.get(w))nodes.add(j)
		}
		parts.push({ports:sorted(tips.filter(i=>nodes.has(i))),
			forks:sorted([...nodes].filter(i=>!tips.includes(i)&&adj.get(i).size>2))})
	}
	const reasons=[]
	if(new Set(tips).size===1)reasons.push('shared-terminal')
	if(circular&&anchors.length<2&&parts.some(p=>p.forks.length))reasons.push('circular-branch')
	if(!parts.some(p=>tips.every(i=>p.ports.includes(i)))&&
		parts.some(p=>p.ports.length&&p.forks.length))reasons.push('incomplete-branched-carrier')
	return {parts,reasons}
}
function sameContacts(a,b){
	return sorted(a).join()===sorted(b).join()
}
function candidates(ctx){
	const {g,r}=ctx,{edges}=primitives(ctx.res),out=[]
	const nodes=new Map()
	for(const n of g.nodes){
		const k=[n.x,n.y].join()
		if(!nodes.has(k))nodes.set(k,[])
		nodes.get(k).push(n.id)
	}
	for(const b of r.beams){
		if(b.stems.length<2||!b.lineIds.length||b.hypothesis)continue
		const signals=r.signals.filter(t=>t.kind==='punte-deschisă'&&sameContacts(b.stems,t.stems))
		if(!signals.length)continue
		const group=only(r.beamGroups.filter(a=>a.some(i=>b.stems.includes(i))))
		if(!group||!sameContacts(group,b.stems))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(!ss.every(s=>s?.freePoint&&only(s.beams)===b.id))continue
		const tips=ss.map(s=>only(nodes.get(s.freePoint.join())||[]))
		if(tips.includes(undefined))continue
		const anchors=ss.filter(s=>s.heads.some(i=>r.heads.some(h=>h.id===i&&h.stems.includes(s.id)))).map(s=>s.id)
		const es=g.edges.filter(e=>edges.get(e.id).some(i=>b.lineIds.includes(i)))
		if(!es.length)continue
		const circular=ss.every(s=>r.signals.some(t=>t.kind==='tijă-din-punte'&&t.stems.includes(s.id)))
		const proof=examine(es,tips,anchors,circular)
		if(proof.reasons.length)out.push({beam:b.id,stems:b.stems,tips,anchors,edges:sorted(es.map(e=>e.id)),...proof})
	}
	return out
}
module.exports={candidates,examine,sameContacts}

// Defer a whole carrier. Preserve its count as a counterfactual so that
// dropping the edge cannot silently force an unbeamed duration.
function defer(r,p){
	const beam=r.beams.find(b=>b.id===p.beam),stems=r.stems.filter(s=>p.stems.includes(s.id))
	const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
	const group=r.beamGroups.find(t=>t.includes(stems[0].id))
	const links=r.links.beamStem.filter(t=>t.beamId===p.beam)
	const prior=structuredClone({beam,stems,heads,group,links,signals:[],touches:[]})
	for(const [i,t] of r.signals.entries()){
		if(!t.incidence?.beams?.includes(p.beam))continue
		prior.signals.push({i,incidence:structuredClone(t.incidence)})
		t.incidence.beams=t.incidence.beams.filter(id=>id!==p.beam)
		t.incidence.beamStems=t.incidence.beamStems.filter(id=>t.incidence.beams.some(k=>r.beams.find(b=>b.id===k)?.stems.includes(id)))
	}
	for(const list of ['unexplained','residual','disagree'])for(const [i,u] of (r[list]||[]).entries())if(u.touches?.beams?.includes(p.beam)){
		prior.touches.push({list,i,beams:u.touches.beams})
		u.touches.beams=u.touches.beams.filter(id=>id!==p.beam)
	}
	for(const s of stems){
		s.alternatives=[...(s.alternatives||[]),{source:'punte-deschisă',beamCount:s.beamCount}]
		s.beams=[]
		s.beamCount=0
		s.hypothesis=true
	}
	for(const h of heads)h.duration=null
	r.beams=r.beams.filter(b=>b!==beam)
	r.beamGroups=r.beamGroups.filter(g=>g!==group)
	r.links.beamStem=r.links.beamStem.filter(q=>q.beamId!==p.beam)
	r.signals.push({kind:'grindă-ambiguă',source:'pen-open',stems:p.stems,heads:heads.map(h=>h.id),
		hypothesis:true,proof:p,prior,note:'Puntea nu justifică independent toate contactele. Numărul de grinzi și durata rămân deschise.'})
}
module.exports.defer=defer
