'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const pair=(n,a,b)=>n.through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&!used.has(t.id)&&!t.class&&t.assignedStem==null&&
		!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length)&&!r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))
	for(const st of r.staves){
		const parts=free.filter(t=>!t.staves.length||t.staves.includes(st.id)),ids=new Set(parts.flatMap(t=>t.edges))
		const row=es=>only(st.rows.flatMap((q,i)=>es.every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))?[i]:[]))
		function cross(n,path){
			const sides=arms(n).filter(e=>!path.includes(e))
			if(!n.masses.length&&sides.length===2&&pair(n,...sides))return row(sides)
		}
		for(const tip of g.nodes.filter(n=>n.degree===3&&!n.masses.length)){
			const ends=arms(tip).filter(e=>ids.has(e.id)&&leaf(other(tip,e)))
			if(ends.length!==2)continue
			const tail=only(arms(tip).filter(e=>!ends.includes(e)))
			if(!tail||!ids.has(tail.id))continue
			const shaft=[tail]
			let n=other(tip,tail)
			const rows=[]
			while(n.degree===4){
				const prev=shaft.at(-1),next=only(arms(n).filter(e=>e!==prev&&pair(n,e,prev)))
				if(!next||!ids.has(next.id)||shaft.includes(next))break
				const i=cross(n,[prev,next])
				if(i==null)break
				rows.push(i)
				shaft.push(next)
				n=other(n,next)
			}
			if(rows.length<2||n.degree!==4)continue
			const step=rows[1]-rows[0]
			if(Math.abs(step)!==1||!rows.every((q,i)=>q===rows[0]+step*i))continue
			const link=only(arms(n).filter(e=>!shaft.includes(e)&&ids.has(e.id)))
			if(!link||cross(n,[link,shaft.at(-1)])!==rows.at(-1)+step)continue
			const end=other(n,link)
			if(cross(end,[link])!==rows.at(-1)+2*step)continue
			const proof=[...shaft,...ends,link],path=proof.map(e=>e.id)
			if(!supported(proof,g.nodes,im)||parts.some(t=>t.edges.some(i=>path.includes(i))&&!t.edges.every(i=>path.includes(i))))continue
			const lines=edges.get(tail.id).filter(k=>shaft.every(e=>edges.get(e.id).includes(k)))
			if(!lines.length||!ends.every(e=>edges.get(e.id).some(k=>lines.includes(k))))continue
			out.push({kind:'note',staff:st.id,edges:path,lines,base:n.id,tip:tip.id,x:(n.x+end.x)/2,y:(n.y+end.y)/2})
		}
	}
	for(const signal of r.signals.filter(t=>t.kind==='portativ-ambiguu'&&t.staves?.length===2)){
		const s=r.stems.find(s=>s.id===only(signal.stems))
		if(!s?.headPoint||!s.freePoint||s.beams.length||s.beamCount||s.alternatives?.length)continue
		const h=r.heads.find(q=>q.id===only(s.heads)&&only(q.stems)===s.id&&q.hollow)
		if(!h||r.signals.some(t=>t!==signal&&(t.stems?.includes(s.id)||t.heads?.includes(h.id))))continue
		if(r.links.accidentalHead?.some(t=>(t.headId??t.head)===h.id))continue
		const point=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
		const base=point(s.headPoint),tip=point(s.freePoint)
		if(!base||base.masses.length||base.degree!==3||!tip||!leaf(tip))continue
		const tail=only(arms(tip))
		if(!tail||other(tip,tail)!==base)continue
		const ring=arms(base).filter(e=>e!==tail)
		const face=only(g.faces.filter(f=>ring.every(e=>f.boundary.edges.includes(e.id))&&!f.boundary.edges.includes(tail.id)))
		if(!face)continue
		const cycle=face.boundary.edges.map(i=>g.edges[i])
		if(!cycle.every(e=>[g.nodes[e.a],g.nodes[e.b]].every(n=>n===base||!n.masses.length&&n.degree===2)))continue
		const proof=[...cycle,tail]
		if(!supported(proof,g.nodes,im))continue
		out.push({kind:'loop',staff:s.staff,stem:s.id,head:h.id,edges:proof.map(e=>e.id)})
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply({res,relations:r},p){
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const shared={hypothesis:true,staff:p.staff,source:'pen-row-fork'}
	let {head,stem}=p
	if(p.kind==='note'){
		head=next(r.heads)
		stem=next(r.stems)
		const base=res.graph.nodes[p.base],tip=res.graph.nodes[p.tip]
		r.heads.push({...shared,id:head,x:p.x,y:p.y,stems:[stem],size:[0,0],hollow:false,pos:null,duration:null,alternatives:[]})
		r.stems.push({...shared,id:stem,heads:[head],lineIds:p.lines,beams:[],beamCount:0,alternatives:[],
			x1:base.x,y1:base.y,x2:tip.x,y2:tip.y,headPoint:[base.x,base.y],freePoint:[tip.x,tip.y]})
		r.links.headStem.push({headId:head,stemId:stem,contact:'junction',hypothesis:true})
	}
	r.signals.push({...shared,heads:[head],stems:[stem],kind:'ancoră-ambiguă',proof:p})
}
module.exports.apply=apply
