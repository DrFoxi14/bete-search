'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&!used.has(u.id))
	const ports=new Map()
	for(const u of strokes)for(const id of u.edges){
		const e=g.edges[id]
		for(const j of [e.a,e.b]){
			if(!ports.has(j))ports.set(j,new Set())
			ports.get(j).add(u)
		}
	}
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads)),staff=r.staves.find(t=>t.id===s.staff)
		if(!h||h.hollow||only(h.stems)!==s.id||!staff||!s.freePoint||s.beams.length||s.beamCount)continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip||tip.degree!==2||!ports.has(tip.id))continue
		const shaft=only(at.get(tip.id).filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))))
		if(!shaft)continue
		for(const first of ports.get(tip.id)){
			const walk=(start,u)=>{
				const remaining=new Set(u.edges),vs=[start],path=[]
				while(remaining.size){
					const e=only(at.get(vs.at(-1)).filter(q=>remaining.has(q.id)))
					if(!e)return
					const j=other(e,vs.at(-1))
					if(vs.includes(j))return
					remaining.delete(e.id)
					path.push(e)
					vs.push(j)
				}
				return {vs,path}
			}
			const a=walk(tip.id,first)
			if(!a||a.path.includes(shaft))continue
			const join=a.vs.at(-1)
			for(const second of ports.get(join)){
				if(second===first)continue
				const b=walk(join,second)
				if(!b||g.nodes[b.vs.at(-1)].degree!==1||b.vs.slice(1).some(j=>a.vs.includes(j)))continue
				const path=[...a.path,...b.path],vs=[...a.vs,...b.vs.slice(1)]
				const crossings=vs.filter(j=>g.nodes[j].degree===4)
				if(crossings.length!==2||vs.some(j=>g.nodes[j].masses.length))continue
				const [x,y]=crossings
				const bridge=only(at.get(x).filter(e=>other(e,x)===y&&!path.includes(e)))
				if(!bridge)continue
				const on=(row,e)=>edges.get(e.id).some(k=>row.lineIds.includes(k))
				const row=only(staff.rows.filter(t=>on(t,bridge)&&crossings.every(j=>g.nodes[j].through.some(pair=>
					pair.includes(bridge.id)&&pair.every(k=>on(t,g.edges[k]))))))
				if(!row||path.some(e=>on(row,e)))continue
				if(!vs.slice(1,-1).every(j=>j===join||g.nodes[j].degree===2||crossings.includes(j)))continue
				const rim=path.slice(vs.indexOf(x),vs.indexOf(y))
				const faces=g.faces.filter(f=>f.runs.length&&[bridge,...rim].every(e=>f.boundary.edges.includes(e.id)))
				if(!faces.length)continue
				const proof=[shaft,...path,bridge]
				if(!supported(proof,g.nodes,im))continue
				out.push({stem:s.id,head:h.id,strokes:[first.id,second.id],edges:proof.map(e=>e.id),faces:faces.map(f=>f.id)})
			}
		}
	}
	return out.filter(p=>out.every(t=>t===p||t.stem!==p.stem&&!t.strokes.some(k=>p.strokes.includes(k))))
}
function apply({relations:r},p){
	const h=r.heads.find(t=>t.id===p.head)
	r.signals.push({kind:'steag-ambiguu',source:'pen-flag-row-loop',flags:1,heads:[p.head],stems:[p.stem],proof:p,
		items:p.strokes.map(id=>({kind:'trăsătură',id})),readings:['fără steag','1 steag'],hypothesis:true,priorDuration:h.duration})
	h.duration=null
}
module.exports={candidates,apply}
