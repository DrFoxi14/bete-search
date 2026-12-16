'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const leaf=j=>arms(j).length===1&&!g.nodes[j].masses.length
	const U=j=>r.frame.d[0]*g.nodes[j].x+r.frame.d[1]*g.nodes[j].y
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.assignedStem==null&&t.touches&&
		!['heads','stems','beams','barlines'].some(k=>t.touches[k]?.length)&&!r.symbols.some(s=>s.edges?.some(i=>t.edges.includes(i))))
	const owner=es=>only(free.filter(t=>t.edges.length===es.length&&es.every(e=>t.edges.includes(e.id))))
	for(const t of free){
		if(t.edges.length!==3||t.touches.rows?.length!==2)continue
		const shaft=t.edges.map(i=>g.edges[i])
		const start=only(shaft.flatMap(e=>[e.a,e.b]).filter(leaf))
		if(start==null)continue
		const first=only(arms(start)),a=other(first,start)
		const mid=only(arms(a).filter(e=>e!==first&&shaft.includes(e)))
		if(!mid||!g.nodes[a].through.some(p=>p.includes(first.id)&&p.includes(mid.id)))continue
		const b=other(mid,a),last=only(arms(b).filter(e=>e!==mid&&shaft.includes(e)))
		if(!last||!g.nodes[b].through.some(p=>p.includes(mid.id)&&p.includes(last.id)))continue
		const j=other(last,b)
		if([a,b,j].some(v=>g.nodes[v].masses.length))continue
		const outer=only(arms(a).filter(e=>!shaft.includes(e)))
		if(!outer)continue
		const c=other(outer,a)
		if(U(c)<=U(a)||g.nodes[c].masses.length)continue
		const staff=r.staves.find(s=>s.id===only(t.staves))
		if(!staff)continue
		for(const [i,row] of staff.rows.entries()){
			const left=only(arms(b).filter(e=>!shaft.includes(e)&&on(e,row)&&U(other(e,b))<U(b)))
			const right=only(arms(c).filter(e=>e!==outer&&on(e,row)&&U(other(e,c))>U(c)))
			if(!left||!right)continue
			const inner=only(arms(b).filter(e=>!shaft.includes(e)&&e!==left))
			if(!inner||U(other(inner,b))<=U(b))continue
			const mass=only(g.nodes[other(inner,b)].masses)
			if(mass==null||g.masses[mass].holes||!g.masses[mass].nodes.every(v=>arms(v).every(e=>e===inner)))continue
			const flags=[owner([outer]),owner([inner])]
			if(flags.some(f=>!f))continue
			const head=only(arms(j).filter(e=>e!==last&&U(other(e,j))<U(j)))
			if(!head)continue
			const v=other(head,j),tail=only(arms(v).filter(e=>e!==head&&leaf(other(e,v))))
			if(!tail||!owner([head,tail])||!g.nodes[v].through.some(p=>p.includes(head.id)&&p.includes(tail.id)))continue
			const adjacent=only(staff.rows.filter((q,k)=>Math.abs(i-k)===1&&
				arms(j).some(e=>e!==last&&e!==head&&on(e,q))&&arms(v).some(e=>e!==head&&e!==tail&&on(e,q))))
			if(!adjacent)continue
			const rail=only(arms(j).filter(e=>e!==head&&e!==last&&on(e,adjacent)))
			const back=only(arms(v).filter(e=>e!==head&&e!==tail&&on(e,adjacent)))
			if(!rail||!back)continue
			const proof=[...shaft,outer,inner,head,tail,left,right,rail,back]
			if(!proof.every(e=>supported([e],g.nodes,im)))continue
			out.push({staff:staff.id,tip:start,base:j,head:head.id,shaft:t.id,flags:flags.map(f=>f.id),mass,edges:proof.map(e=>e.id)})
		}
	}
	for(const p of out){
		const points=g.edges[p.head].points
		p.point=points[Math.floor(points.length/2)]
		const arc=attachment({res,relations:r},p,im)
		if(arc)p.arc=arc
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.shaft===q.shaft||p.head===q.head)))
}
// Look for a separate continuous stroke between this head and the next
// event. Only the score layer can test the non-metric interpretation.
function attachment({res,relations:r},p,im){
	const g=res.graph,{at,edges}=primitives(res)
	const arms=j=>at.get(j)||[]
	const u=([x,y])=>r.frame.d[0]*x+r.frame.d[1]*y
	const U=j=>u([g.nodes[j].x,g.nodes[j].y])
	const lo=u(p.point)
	const notes=r.heads.filter(h=>h.staff===p.staff&&u([h.x,h.y])>lo)
	const hi=Math.min(...notes.map(h=>u([h.x,h.y])))
	const target=only(notes.filter(h=>u([h.x,h.y])===hi))
	if(!target||target.stems.length!==1||r.barlines.some(b=>b.staves.includes(p.staff)&&lo<=b.U&&b.U<=hi))return
	const rows=r.staves.find(s=>s.id===p.staff).rows
	const paths=[]
	for(const n of g.nodes){
		if(arms(n.id).length!==1||n.masses.length||U(n.id)>=lo)continue
		let j=n.id,e=only(arms(j))
		const path=[],contacts=[]
		while(e&&!path.includes(e)){
			path.push(e)
			j=other(e,j)
			if(g.nodes[j].masses.length||U(j)>=hi)break
			if(arms(j).length===1){
				if(U(j)>lo&&contacts.length>=2&&supported(path,g.nodes,im)&&path.every(q=>!p.edges.includes(q.id)))
					paths.push({target:target.id,stem:target.stems[0],edges:path.map(t=>t.id),contacts})
				break
			}
			const pair=only(g.nodes[j].through.filter(t=>t.includes(e.id)))
			const next=arms(j).length===2?only(arms(j).filter(q=>q!==e)):pair&&g.edges[pair.find(i=>i!==e.id)]
			if(!next)break
			const sides=arms(j).filter(q=>q!==e&&q!==next)
			if(sides.length){
				const row=only(rows.filter(t=>sides.every(q=>edges.get(q.id).some(i=>t.lineIds.includes(i)))))
				if(!row)break
				contacts.push(rows.indexOf(row))
			}
			e=next
		}
	}
	return only(paths)
}
function apply({res,relations:r},p){
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const shared={hypothesis:true,staff:p.staff,source:'pen-fork-turn'}
	const id=next(r.stems),head=next(r.heads),a=res.graph.nodes[p.tip],b=res.graph.nodes[p.base]
	r.stems.push({...shared,id,heads:[head],lineIds:[],beams:[],beamCount:0,alternatives:[],
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:[b.x,b.y],freePoint:[a.x,a.y]})
	r.heads.push({...shared,id:head,x:p.point[0],y:p.point[1],size:[0,0],stems:[id],duration:null,pos:null,alternatives:[{fill:'unresolved'}]})
	r.links.headStem.push({stemId:id,headId:head,contact:'branch',hypothesis:true})
	for(const [k,i] of p.flags.entries())r.signals.push({...shared,kind:'steag-ambiguu',heads:[head],stems:[id],flags:k+1,
		items:[{kind:'trăsătură',id:i}],proof:p})
}
module.exports={candidates,apply}
