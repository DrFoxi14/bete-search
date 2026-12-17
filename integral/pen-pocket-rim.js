'use strict'
const {primitives}=require('./pen-motifs')
const {enclosed}=require('./fill-ink')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const {retire}=require('./pen-competing')
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at}=primitives(res),out=[],nodes=new Map()
	for(const n of g.nodes){
		const key=[n.x,n.y].join()
		nodes.set(key,nodes.has(key)?null:n)
	}
	for(const s of r.stems){
		if(s.heads.length!==1||s.beams.length||s.beamCount||s.alternatives?.length)continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h||h.stems.length!==1||h.stems[0]!==s.id||h.staff!==s.staff||h.alternatives?.length!==1)continue
		const alt=h.alternatives[0]
		if(alt.fill!=='gol'||alt.faces?.length!==1)continue
		const f=g.faces[alt.faces[0]]
		if(!f||f.boundary.masses.length!==1||!enclosed(f,im))continue
		const m=g.masses[f.boundary.masses[0]]
		const start=nodes.get(s.freePoint?.join()),end=nodes.get(s.headPoint?.join())
		if(!start||start.masses.length||!end||!m.nodes.includes(end.id)||m.holes)continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
		if(signals.length!==1||signals[0].kind!=='umplere-ambiguă'||signals[0].heads.length!==1||signals[0].stems.length!==1)continue
		if(r.beams.some(t=>t.stems.includes(s.id))||r.beamGroups.some(t=>t.includes(s.id)))continue
		const touches=t=>t.headId===h.id||t.stemId===s.id
		const links=r.links.headStem.filter(touches)
		if(links.length!==1||links[0].headId!==h.id||links[0].stemId!==s.id)continue
		if(Object.entries(r.links).some(([k,a])=>k!=='headStem'&&Array.isArray(a)&&a.some(touches)))continue
		// Follow the stem and the returning rim separately. The two paths
		// must meet only at the start and through the same ink mass.
		// A face can also list dead ends touching the enclosed background.
		const core=new Set(f.boundary.edges)
		let changed=true
		while(changed){
			changed=false
			for(const i of core){
				const e=g.edges[i]
				if([e.a,e.b].some(v=>!m.nodes.includes(v)&&!at.get(v).some(t=>t!==e&&core.has(t.id)))){
					core.delete(i)
					changed=true
				}
			}
		}
		const paths=[]
		for(const e of at.get(start.id)||[]){
			if(!core.has(e.id))continue
			const seen=new Set([start.id]),path=[e]
			let v=other(e,start.id)
			while(!seen.has(v)&&!g.nodes[v].masses.length){
				seen.add(v)
				const next=at.get(v).filter(t=>t!==path.at(-1)&&core.has(t.id))
				if(next.length!==1)break
				path.push(next[0])
				v=other(next[0],v)
			}
			if(m.nodes.includes(v))paths.push({v,path,seen})
		}
		if(paths.length!==2)continue
		const shaft=paths.find(t=>t.v===end.id),back=paths.find(t=>t.v!==end.id)
		if(!shaft||!back||!shaft.path.every(e=>e.lineIds.some(i=>s.lineIds.includes(i))))continue
		if([...shaft.seen].some(i=>i!==start.id&&back.seen.has(i)))continue
		const body=paths.flatMap(t=>t.path)
		if(body.length!==core.size)continue
		const arms=m.nodes.flatMap(v=>(at.get(v)||[]).filter(e=>!body.includes(e)))
		if(arms.length!==1)continue
		const staff=r.staves.find(t=>t.id===s.staff)
		const rows=e=>staff.rows.flatMap((row,i)=>row.lineIds.some(k=>e.lineIds.includes(k))?[i]:[])
		const first=at.get(start.id).filter(e=>!body.includes(e))
		if(first.length!==1||!rows(first[0]).some(i=>rows(arms[0]).some(j=>Math.abs(i-j)===1)))continue
		const edges=[...body,...arms,...first],pixels=[]
		for(const [y,l,z] of m.runs)for(let x=l;x<=z;x++)pixels.push([x,y])
		if(!continuous([...edges.map(sampled),{a:end.id,b:back.v,points:pixels}],g.nodes,im))continue
		out.push({head:h.id,stem:s.id,staff:s.staff,face:f.id,mass:m.id,edges:edges.map(e=>e.id),ports:[end.id,back.v],start:start.id})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.face===q.face||p.mass===q.mass)))
}
function apply({relations:r},p){
	const h=r.heads.find(t=>t.id===p.head)
	const prior=retire(r,{stems:[p.stem],heads:[]})
	prior.heads=[structuredClone(h)]
	Object.assign(h,{stems:[],staves:[p.staff],duration:null,source:'pen-pocket-rim',hypothesis:true,hollow:true,alternatives:[]})
	r.signals.push({source:h.source,kind:'contur-ambiguu',heads:[p.head],stems:[],staves:h.staves,
		proof:p,prior,hypothesis:true,readings:['contur fără tijă','contur cu tijă și umplere ambiguă']})
}
module.exports={candidates,apply}
