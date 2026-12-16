'use strict'
const {beamPath}=require('./pen-beam-path')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
function spans({res,relations:r},m,im){
	const {edges}=primitives(res),g=res.graph,proofs=[]
	const stems=new Map(r.stems.map(s=>[s.id,s]))
	for(const b of r.beams){
		if(!b.strokes||b.lineIds.length<2)continue
		const routes=[]
		for(const p of m.pairs){
			const ids=p.notes.map(j=>b.stems.filter(id=>{
				const s=stems.get(id)
				return s.heads.length&&s.lineIds.includes(m.notes[j].line)
			}))
			if(ids.some(a=>a.length!==1)||ids[0][0]===ids[1][0])continue
			const path=p.edges.map(i=>g.edges[i])
			if(!path.every(e=>edges.get(e.id).some(k=>b.lineIds.includes(k)))||!supported(path,g.nodes,im))continue
			const [a,c]=p.notes
			let v=m.notes[a].tip
			const seen=new Set([v])
			for(const e of path){
				if(e.a!==v&&e.b!==v)break
				v=e.a+e.b-v
				seen.add(v)
			}
			if(v!==m.notes[c].tip||seen.size!==path.length+1)continue
			routes.push({a,c,edges:p.edges},{a:c,c:a,edges:[...p.edges].reverse()})
		}
		const witnesses=[]
		for(const ac of routes)for(const ab of routes){
			if(ac.a!==ab.a||ac.a>=ac.c||ab.c===ac.c)continue
			const bc=routes.find(t=>t.a===ab.c&&t.c===ac.c&&[...ab.edges,...t.edges].join()===ac.edges.join())
			if(!bc||routes.some(q=>q.edges.some(k=>!ac.edges.includes(k))))continue
			const notes=[ac.a,ab.c,ac.c].map(j=>m.notes[j])
			if(new Set(notes.map(t=>t.head)).size!==notes.length||new Set(notes.map(t=>t.line)).size!==notes.length)continue
			const lineIds=b.lineIds.filter(k=>ac.edges.some(i=>edges.get(i).includes(k)))
			if(lineIds.length===b.lineIds.length)continue
			witnesses.push({beam:b.id,notes,edges:ac.edges,split:ab.edges.length,lineIds})
		}
		if(witnesses.length===1)proofs.push(witnesses[0])
	}
	return proofs
}
function apply(r,p,res){
	const beam=r.beams.find(b=>b.id===p.beam)
	const prior=structuredClone(beam)
	r.beams[r.beams.indexOf(beam)]=beamPath(res,beam.id,beam.stems,p.edges,p.lineIds)
	r.signals.push({kind:'grindă-ambiguă',source:'pen-span',proof:p,prior,hypothesis:true,stems:beam.stems,heads:[]})
}
module.exports={spans,apply}
