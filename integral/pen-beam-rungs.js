'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const claimed=new Set([...r.beams,...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const owns=(b,e)=>edges.get(e.id).some(i=>b.lineIds.includes(i)&&!rows.has(i))
	const stems=new Map(r.stems.map(s=>[s.id,s]))
	const nodes=new Map()
	for(const n of g.nodes){
		const k=[n.x,n.y].join()
		nodes.set(k,nodes.has(k)?null:n)
	}
	function sides(b,v){
		const arms=at.get(v).filter(e=>owns(b,e))
		if(arms.length!==2||!g.nodes[v].through.some(pair=>arms.every(e=>pair.includes(e.id))))return
		return arms.map(first=>{
			const seen=new Set(),path=[]
			let j=v,e=first
			while(e&&!seen.has(j)){
				seen.add(j)
				j=end(e,j)
				path.push(e)
				const pair=only(g.nodes[j].through.filter(t=>t.includes(e.id)))
				const next=only(at.get(j).filter(q=>q!==e&&owns(b,q)&&(pair?pair.includes(q.id):g.nodes[j].degree===2)))
				const contacts=at.get(j).filter(q=>q!==e&&!owns(b,q))
				const hits=b.stems.filter(id=>contacts.some(q=>owns(stems.get(id),q)))
				if(hits.length)return {node:j,stem:only(hits),path}
				e=next
			}
		})
	}
	for(const s of r.stems){
		const a=r.beams.find(b=>b.id===only(s.beams)),v=nodes.get(s.freePoint?.join())
		if(!v||!a||a.stems.length<3||!a.stems.includes(s.id)||s.beamCount!==1||!s.heads.length)continue
		const shaft=only(at.get(v.id).filter(e=>owns(s,e)))
		if(!shaft)continue
		const left=sides(a,v.id)
		if(!left||left.some(t=>t?.stem===undefined)||left[0].stem===left[1].stem)continue
		for(const b of r.beams){
			if(a===b||b.multiplicity||b.parent!=null||b.stems.includes(s.id)||!left.every(t=>b.stems.includes(t.stem)))continue
			for(const link of at.get(v.id)){
				if(!edges.get(link.id).length||edges.get(link.id).some(k=>rows.has(k)||claimed.has(k)))continue
				const w=end(link,v.id)
				const right=sides(b,w)
				if(!right||right.some(t=>!t))continue
				const cells=[]
				for(const t of left){
					const u=only(right.filter(q=>q.stem===t.stem))
					if(!u)continue
					const outer=only(at.get(t.node).filter(e=>end(e,t.node)===u.node&&owns(stems.get(t.stem),e)))
					if(!outer)continue
					const path=[link,...t.path,outer,...u.path]
					if(!supported(path,g.nodes,im))continue
					const paper=separates(path,g,im)
					if(paper)cells.push({stem:t.stem,paper,edges:path.map(e=>e.id)})
				}
				if(cells.length!==2||cells[0].edges.some(i=>i!==link.id&&cells[1].edges.includes(i)))continue
				const ids=[shaft.id,...new Set(cells.flatMap(t=>t.edges))]
				if(!supported(ids.map(i=>g.edges[i]),g.nodes,im))continue
				out.push({stem:s.id,parent:a.id,beam:b.id,link:link.id,cells,edges:ids})
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.beam===q.beam)))
}
function apply({relations:r},p){
	const b=r.beams.find(t=>t.id===p.beam),s=r.stems.find(t=>t.id===p.stem)
	const prior=structuredClone({stem:s,beam:b,heads:r.heads.filter(h=>s.heads.includes(h.id))})
	b.stems=[...b.stems,p.stem]
	b.optionalRung=p.stem
	s.beams=[...s.beams,p.beam]
	s.alternatives.push({source:'pen-beam-rungs',beamCount:2})
	r.links.beamStem.push({stemId:p.stem,beamId:p.beam,hypothesis:true,contact:'branch'})
	for(const h of r.heads)if(s.heads.includes(h.id))h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-beam-rungs',stems:[p.stem],proof:p,prior,hypothesis:true})
}
module.exports={candidates,apply}
