'use strict'
const {path}=require('./ink-node-path')
const {compile,models}=require('./score-system')
const {solve}=require('./score-equations')
// Observe a path along the recorded beam carrier. A shared staff route
// alone is not sufficient to assign a new owner.
function paths({relations:r,res:{graph:g}},im){
	const [dx,dy]=r.frame.d,U=([x,y])=>x*dx+y*dy
	const nodes=new Map(),out=[]
	for(const t of g.nodes){
		const key=[t.x,t.y].join()
		nodes.set(key,nodes.has(key)?null:t.id)
	}
	const tip=s=>nodes.get(s.freePoint?.join())
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(y=>y.lineIds)))
	const checked=new Map()
	for(const b of r.beams){
		if(!b.lineIds?.length||!b.stems.length)continue
		const ends=[U([b.x1,b.y1]),U([b.x2,b.y2])]
		const at=new Map()
		for(const e of g.edges){
			if(!e.lineIds.some(i=>b.lineIds.includes(i))&&!b.edges?.includes(e.id))continue
			if(!checked.has(e.id))checked.set(e.id,!!path(e,g.nodes,im))
			if(!checked.get(e.id))continue
			for(const v of [e.a,e.b]){
				if(!at.has(v))at.set(v,[])
				at.get(v).push(e)
			}
		}
		const linked=r.stems.filter(t=>b.stems.includes(t.id)&&t.beams.includes(b.id)&&
			r.links.beamStem.some(q=>q.stemId===t.id&&q.beamId===b.id))
		for(const s of r.stems){
			const v=tip(s)
			if(!at.has(v)||!s.heads.length||s.beams.includes(b.id)||b.stems.includes(s.id))continue
			const seen=new Map([[v,[]]])
			for(const [k,route] of seen)for(const e of at.get(k)){
				const j=e.a+e.b-k
				if(!seen.has(j))seen.set(j,route.concat(e.id))
			}
			const peers=linked.filter(t=>t.staff===s.staff&&seen.get(tip(t))?.length)
			if(!peers.length)continue
			const routes=peers.map(t=>({peer:t.id,edges:seen.get(tip(t))}))
			const shared=[...new Set(routes.flatMap(t=>t.edges))].filter(i=>g.edges[i].lineIds.some(j=>rows.has(j)))
			const interior=Math.min(...ends)<U(s.freePoint)&&U(s.freePoint)<Math.max(...ends)
			out.push({staff:s.staff,stem:s.id,beam:b.id,node:v,routes,shared,interior})
		}
	}
	return out
}
function eligible(r,q){
	const s=r.stems.find(t=>t.id===q.stem),b=r.beams.find(t=>t.id===q.beam)
	if(!q.interior||!s||!b||s.beams.length||s.beamCount||b.multiplicity||
		b.optionalContact!==undefined||b.optionalRung!==undefined||s.staff!==q.staff)return false
	if(r.openFlagRuns?.some(t=>t.beam===b.id||t.stems.includes(s.id))||r.detachedRuns?.some(t=>t.stems.includes(s.id)))return false
	if(r.openBeamContacts?.some(t=>t.beam===b.id||t.contacts.some(c=>c.stem===s.id)))return false
	if(r.signals.some(t=>t.source==='pen-beam-splice'&&t.proof.stem===s.id))return false
	return s.heads.length>0&&s.heads.every(id=>r.heads.some(h=>h.id===id&&h.staff===s.staff&&h.stems.length===1&&h.stems[0]===s.id)&&
		r.links.headStem.some(t=>t.headId===id&&t.stemId===s.id))
}
// This is an alternative input for incidence checks only. The unmodified
// graph remains available even when the new component is inconsistent.
function branch(input,q){
	const r=input.relations
	if(!eligible(r,q))throw Error('Stale beam interior')
	const stems=r.stems.map(s=>s.id!==q.stem?s:{...s,beams:[q.beam],beamCount:1,hypothesis:true,
		alternatives:[...(s.alternatives||[]),{source:'interior-omitted',beamCount:0}]})
	const beams=r.beams.map(b=>b.id!==q.beam?b:{...b,stems:b.stems.concat(q.stem),optionalRung:q.stem,hypothesis:true})
	const beamStem=r.links.beamStem.concat({stemId:q.stem,beamId:q.beam,hypothesis:true})
	return {...input,relations:{...r,stems,beams,links:{...r.links,beamStem}}}
}
function support(input,q,m){
	const {vars,rows}=compile(input,m.allowUnlinked,m.reviewFill)
	const id=vars.findIndex(v=>v.kind==='beam'&&v.ref===q.beam)
	const constraints=rows.filter(t=>t.kind==='incidence')
	const part=solve(vars.map(v=>v.choices.length),constraints).find(t=>t.ids.includes(id))
	const choices=part.support[part.ids.indexOf(id)].map(i=>vars[id].choices[i])
	return {model:m.suffix,connected:choices.some(t=>t.take&&t.omitStem!==q.stem),
		omitted:choices.some(t=>!t.take||t.omitStem===q.stem)}
}
function review(input,im){
	const pool=paths(input,im).filter(q=>eligible(input.relations,q))
	const contacts=[]
	for(const q of pool){
		if(pool.some(t=>t!==q&&(t.stem===q.stem||t.beam===q.beam)))continue
		const next=branch(input,q)
		contacts.push({...q,support:models.map(m=>support(next,q,m)),assigned:false})
	}
	return {contacts,conditional:true,reconstructed:false}
}
module.exports={paths,eligible,branch,support,review}
