'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
function* parts({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res)
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.staves?.length===1&&t.edges?.length&&
		t.assignedStem==null&&!used.has(t.id)&&!t.edges.some(i=>claimed.has(i)))
	const reserved=new Set([...(r.stems||[]),...(r.beams||[]),...r.barlines].flatMap(t=>t.lineIds||[]))
	const own=new Map(),shared=new Set()
	for(const t of strokes)for(const i of t.edges){
		if(own.has(i))shared.add(i)
		own.set(i,t)
	}
	const seen=new Set()
	for(const t of strokes){
		if(seen.has(t))continue
		const group=new Set([t])
		for(const u of group){
			seen.add(u)
			for(const i of u.edges)for(const v of ends(g.edges[i]))for(const e of at.get(v))if(own.has(e.id))group.add(own.get(e.id))
		}
		const st=r.staves.find(q=>q.id===t.staves[0])
		if(!st||[...group].some(u=>u.staves[0]!==st.id))continue
		const es=[...new Set([...group].flatMap(u=>u.edges))].map(i=>g.edges[i])
		if(es.some(e=>shared.has(e.id)||edges.get(e.id).some(i=>reserved.has(i))))continue
		const vs=[...new Set(es.flatMap(ends))]
		const connected=new Set([vs[0]])
		for(const v of connected)for(const e of at.get(v))if(es.includes(e))connected.add(e.a+e.b-v)
		if(connected.size!==vs.length)continue
		if(vs.some(v=>g.nodes[v].masses.length))continue
		const arms=v=>at.get(v).filter(e=>es.includes(e))
		const free=vs.filter(v=>at.get(v).length===1)
		const forks=vs.filter(v=>arms(v).length>2)
		const joints=new Map()
		for(const v of vs){
			const outside=at.get(v).filter(e=>!es.includes(e))
			if(!outside.length)continue
			const rows=st.rows.flatMap((row,i)=>outside.every(e=>edges.get(e.id).some(k=>row.lineIds.includes(k)))?[i]:[])
			if(rows.length!==1||outside.length!==2||!g.nodes[v].through.some(pair=>outside.every(e=>pair.includes(e.id))))break
			joints.set(v,rows[0])
		}
		if(joints.size!==vs.filter(v=>arms(v).length!==at.get(v).length).length||!joints.size)continue
		if(!supported(es,g.nodes,im))continue
		yield {st,group:[...group],es,vs,arms,free,forks,joints}
	}
}
function candidates(input,im){
	const {res:{graph:g},relations:r}=input,out=[]
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const V=n=>n.x*r.frame.n[0]+n.y*r.frame.n[1]
	for(const {st,group,es,vs,arms,free,forks,joints} of parts(input,im)){
		if(forks.length!==1||es.length!==vs.length-1)continue
		const [f]=forks,branches=arms(f)
		if(branches.length!==3)continue
		const rows=[...joints.values()].sort((a,b)=>a-b)
		const through=g.nodes[f].through.filter(pair=>pair.every(i=>branches.some(e=>e.id===i)))
		const mid=st.rows.findIndex((_,i)=>i===st.rows.length-1-i)
		const band=v=>{
			const n=g.nodes[v]
			return st.rows.filter(row=>V(n)>row.a+row.b*U(n)).length
		}
		const reaches=(e,v)=>e.a===v||e.b===v
		let kind,form
		if(free.length===3&&through.length===1&&joints.size===1&&rows[0]===mid){
			// A hooked branch and a continuing shaft, with two exposed
			// ends on one side of the row and one on the other.
			const hook=branches.find(e=>!through[0].includes(e.id))
			const tip=free.find(v=>reaches(hook,v))
			if(tip===undefined||band(tip)!==mid||free.filter(v=>band(v)===mid).length!==2||
				free.filter(v=>band(v)===mid+1).length!==1)continue
			kind='pauză-optime'
			form='hook'
		}else if(free.length===3&&through.length===1&&joints.size===2&&joints.get(f)===rows[0]&&rows[1]===rows[0]+1){
			const leaves=branches.filter(e=>free.some(v=>reaches(e,v)))
			if(leaves.length!==2||leaves.every(e=>through[0].includes(e.id)))continue
			if(!free.some(v=>band(v)===rows[0])||!free.some(v=>band(v)===rows[1]+1))continue
			kind='pauză-pătrime'
			form='fork'
		}else if(free.length===2&&joints.size===4&&rows[1]===rows[2]&&rows[0]+1===rows[1]&&rows[2]+1===rows[3]){
			const loop=branches.map(e=>e.a+e.b-f).filter(v=>joints.get(v)===rows[1])
			if(loop.length!==2||!g.edges.some(e=>!es.includes(e)&&loop.every(v=>reaches(e,v))))continue
			if(!free.some(v=>band(v)===rows[0])||!free.some(v=>band(v)===rows[3]+1))continue
			kind='pauză-pătrime'
			form='return'
		}else continue
		const us=es.flatMap(e=>e.points.map(([x,y])=>U({x,y})))
		if(r.barlines.some(b=>b.staves.includes(st.id)&&Math.min(...us)<=b.U&&b.U<=Math.max(...us)))continue
		out.push({staff:st.id,kind,form,edges:es.map(e=>e.id),strokes:group.map(t=>t.id),fork:f,rows})
	}
	return out
}
function apply({relations:r},p){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),source='pen-rest-junction'
	r.symbols.push({id,source,kind:p.kind,staff:p.staff,edges:p.edges,strokes:p.strokes,masses:[],hypothesis:true,duration:null})
	r.signals.push({source,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof:p,hypothesis:true})
}
module.exports={candidates,apply,parts}
