'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const pair=(n,a,b)=>n.through.some(t=>t.includes(a.id)&&t.includes(b.id))
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&!used.has(t.id)&&t.assignedStem==null&&
		!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length))
	const islands=g.nodes.filter(n=>!n.masses.length&&n.degree>1&&arms(n).every(e=>leaf(other(n,e))))
	for(const st of r.staves){
		const row=e=>only(st.rows.filter(q=>on(e,q)))
		for(const t of strokes.filter(t=>t.staves.includes(st.id))){
			const path=t.edges.map(i=>g.edges[i])
			const ends=[...new Set(path.flatMap(e=>[g.nodes[e.a],g.nodes[e.b]]))].filter(n=>arms(n).filter(e=>path.includes(e)).length===1)
			if(ends.length!==2)continue
			for(const origin of ends){
				const start=only(arms(origin).filter(e=>path.includes(e)))
				const through=arms(origin).filter(e=>e!==start)
				if(through.length!==2||!pair(origin,...through))continue
				const first=row(through[0])
				if(!first||row(through[1])!==first)continue
				const base=other(origin,start),body=only(arms(base).filter(e=>e!==start&&path.includes(e)))
				if(!body)continue
				const pass=arms(base).filter(e=>e!==start&&e!==body)
				if(pass.length!==2||!pair(base,...pass))continue
				const second=row(pass[0])
				if(!second||row(pass[1])!==second)continue
				const step=st.rows.indexOf(second)-st.rows.indexOf(first)
				if(Math.abs(step)!==1)continue
				const gap=other(base,body),tail=only(arms(gap).filter(e=>e!==body&&path.includes(e)))
				if(!tail||!pair(gap,body,tail)||path.length!==3)continue
				const end=other(gap,tail),incoming=only(arms(gap).filter(e=>e!==body&&e!==tail))
				const broken=st.rows[st.rows.indexOf(second)+step],last=st.rows[st.rows.indexOf(second)+2*step]
				if(!incoming||!broken||!last||!on(incoming,broken)||!ends.includes(end))continue
				if([origin,base,gap,end].some(n=>n.masses.length))continue
				const sides=arms(end).filter(e=>on(e,last)&&!leaf(other(end,e)))
				if(sides.length!==2)continue
				for(const arc of arms(end).filter(e=>e!==tail&&!sides.includes(e)&&!leaf(other(end,e)))){
					const outer=[arc]
					let n=other(end,arc)
					while(n.degree===2&&!n.masses.length){
						const e=only(arms(n).filter(q=>!outer.includes(q)))
						if(!e||on(e,broken))break
						outer.push(e)
						n=other(n,e)
					}
					const exit=only(arms(n).filter(e=>!outer.includes(e)&&on(e,broken)))
					if(!exit||n.masses.length||n.degree!==2)continue
					const between=p=>(U(p)-U(gap))*(U(p)-U(n))<0
					if(between(other(gap,incoming))||between(other(n,exit))||
						(U(other(gap,incoming))-U(gap))*(U(other(n,exit))-U(n))>=0)continue
					const side=p=>Math.sign(p.x*r.frame.n[0]+p.y*r.frame.n[1]-broken.a-broken.b*U(p))
					const inner=only(islands.filter(q=>{
						const tips=arms(q).map(e=>other(q,e))
						return [q,...tips].every(between)&&tips.some(p=>side(p)>0)&&tips.some(p=>side(p)<0)
					}))
					if(!inner)continue
					const proof=[...path,...outer,...arms(inner)],ids=proof.map(e=>e.id)
					if(!supported([...path,...outer],g.nodes,im)||!supported(arms(inner),g.nodes,im)||!r.symbols.every(q=>!q.edges?.some(i=>ids.includes(i))))continue
					const us=proof.flatMap(e=>[U(g.nodes[e.a]),U(g.nodes[e.b])])
					if(r.barlines.some(b=>b.staves.includes(st.id)&&Math.min(...us)<=b.U&&b.U<=Math.max(...us)))continue
					const items=[outer,arms(inner)].map(group=>{
						const set=new Set(group.map(e=>e.id))
						const parts=strokes.filter(q=>q.edges.some(i=>set.has(i)))
						if(parts.some(q=>!q.staves.includes(st.id)||q.edges.some(i=>!set.has(i)))||
							group.some(e=>!parts.some(q=>q.edges.includes(e.id))))return null
						return parts.map(q=>q.id)
					})
					if(items.some(t=>!t))continue
					const [x,y]=start.points[Math.floor(start.points.length/2)]
					out.push({staff:st.id,edges:ids,stroke:t.id,headEdge:start.id,x,y,base:base.id,end:end.id,
						lines:[...new Set([body,tail].flatMap(e=>edges.get(e.id)))],items})
				}
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply({relations:r,res},p){
	const next=a=>1+Math.max(-1,...a.map(t=>t.id))
	const head=next(r.heads),stem=next(r.stems),base=res.graph.nodes[p.base],end=res.graph.nodes[p.end]
	const shared={source:'pen-gap-return',staff:p.staff,hypothesis:true}
	r.heads.push({...shared,id:head,x:p.x,y:p.y,stems:[stem],size:[0,0],hollow:false,pos:null,duration:null,alternatives:[]})
	r.stems.push({...shared,id:stem,heads:[head],lineId:only(p.lines),lineIds:p.lines,beams:[],beamCount:0,alternatives:[],
		x1:base.x,y1:base.y,x2:end.x,y2:end.y,headPoint:[base.x,base.y],freePoint:[end.x,end.y]})
	r.links.headStem.push({stemId:stem,headId:head,contact:'ink',hypothesis:true})
	const signal={...shared,heads:[head],stems:[stem],proof:p}
	r.signals.push({...signal,kind:'ancoră-ambiguă',items:[{kind:'trăsătură',id:p.stroke}]})
	for(const [i,ids] of p.items.entries())r.signals.push({...signal,kind:'steag-ambiguu',flags:i+1,
		items:ids.map(id=>({kind:'trăsătură',id})),detached:i===1})
}
module.exports.apply=apply
