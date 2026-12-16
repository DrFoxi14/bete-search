'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const pair=(n,a,b)=>n.through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1],V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&!used.has(t.id)&&t.assignedStem==null&&
		!['stems','beams','barlines'].some(k=>t.touches?.[k]?.length)&&!r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))
	for(const st of r.staves){
		const parts=free.filter(t=>t.staves.includes(st.id)),ids=new Set(parts.filter(t=>!t.touches?.heads?.length).flatMap(t=>t.edges))
		const row=es=>only(st.rows.flatMap((q,i)=>es.every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))?[i]:[]))
		const seats=[]
		for(const id of ids){
			const link=g.edges[id]
			for(const a of [g.nodes[link.a],g.nodes[link.b]]){
				const b=other(a,link)
				if(a.degree!==3||b.degree<3||a.masses.length||b.masses.length)continue
				const end=only(arms(a).filter(e=>e!==link&&pair(a,link,e)&&leaf(other(a,e))))
				if(!end||!ids.has(end.id))continue
				const left=only(arms(a).filter(e=>e!==link&&e!==end))
				const i=row([left])
				if(i==null)continue
				const right=only(arms(b).filter(e=>e!==link&&row([e])===i))
				if(!right||(U(other(a,left))-U(a))*(U(other(b,right))-U(b))>=0)continue
				const tips=arms(b).filter(e=>e!==link&&e!==right)
				if(!tips.every(e=>ids.has(e.id)&&leaf(other(b,e))))continue
				if(tips.length===1&&!pair(b,link,tips[0]))continue
				if(tips.length===1&&a.id>b.id)continue
				const path=[link,end,...tips]
				if(!supported(path,g.nodes,im))continue
				seats.push({i,a,b,path,left,right,x:(a.x+b.x)/2,y:(a.y+b.y)/2})
			}
		}
		for(const s of r.stems.filter(s=>s.staff===st.id&&s.heads.length===1&&s.headPoint&&s.freePoint)){
			const h=r.heads.find(q=>q.id===s.heads[0])
			if(!h||h.hollow||only(h.stems)!==s.id||r.links.accidentalHead?.some(t=>(t.headId??t.head)===h.id))continue
			const node=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
			const base=node(s.headPoint),tip=node(s.freePoint)
			if(!base||!tip)continue
			const barriers=r.heads.filter(q=>q.staff===st.id&&q!==h).map(U).concat(r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U))
			const within=p=>!barriers.some(u=>(U(base)-u)*(U(p)-u)<=0)
			const direction=Math.sign(V(base)-V(tip))
			const seat=only(seats.filter(q=>within(q.a)&&within(q.b)&&direction*(V(q)-V(base))>0))
			if(!seat)continue
			const marks=r.signals.filter(t=>t.stems?.includes(s.id)&&['steag-ambiguu','punct-ambiguu'].includes(t.kind))
			const proof=[...seat.path]
			let flag=null
			if(!s.beams.length&&only(marks)?.flags===1){
				const mass=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
				if(!mass||mass.nodes.length!==3||mass.through.length!==2)continue
				const body=only(arms(base).filter(e=>mass.nodes.includes(other(base,e).id)))
				const upper=only(arms(tip).filter(e=>mass.nodes.includes(other(tip,e).id)))
				if(!body||!upper||!mass.through.some(p=>p.includes(body.id)&&p.includes(upper.id)))continue
				const sides=arms(base).filter(e=>e!==body)
				if(sides.length!==2||!pair(base,...sides)||row(sides)+direction!==seat.i)continue
				const branch=only(mass.nodes.flatMap(j=>arms(g.nodes[j]).filter(e=>!mass.through.flat().includes(e.id)&&leaf(other(g.nodes[j],e)))))
				if(!branch)continue
				const item=only(parts.filter(t=>only(t.edges)===branch.id&&only(t.touches?.heads||[])===h.id))
				if(!item)continue
				const nodes=g.nodes.slice(),j=other(base,body)
				nodes[j.id]={...j,pixels:[...j.pixels,...pixels(mass)]}
				if(!supported([body,upper,branch],nodes,im))continue
				flag=item.id
				proof.push(body,upper,branch)
			}else if(s.beams.length&&!marks.length&&base.degree===3){
				const shaft=only(arms(base).filter(e=>s.inkPath?.edges.includes(e.id)))
				const cross=arms(base).filter(e=>e!==shaft)
				if(!shaft||cross.length!==2||!pair(base,...cross))continue
				const cycle=only(cross.flatMap(e=>{
					const j=other(base,e)
					if(j.degree!==3||j.masses.length)return []
					const armsJ=arms(j).filter(q=>q!==e)
					return g.faces.filter(f=>armsJ.every(q=>f.boundary.edges.includes(q.id))&&!f.boundary.edges.includes(e.id)).flatMap(f=>{
						const boundary=f.boundary.edges.map(k=>g.edges[k])
						const contact=only([seat.left,seat.right].filter(q=>[q.a,q.b].some(n=>boundary.some(t=>t.a===n||t.b===n))))
						if(!contact||!boundary.some(q=>row([q])===seat.i))return []
						return [[e,...boundary,contact]]
					})
				}))
				if(!cycle)continue
				proof.push(...cycle,shaft)
			}else continue
			if(flag==null&&!supported(proof,g.nodes,im))continue
			out.push({staff:st.id,stem:s.id,head:h.id,x:seat.x,y:seat.y,edges:proof.map(e=>e.id),flag})
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
function apply({relations:r},p){
	const source='pen-row-ownership',shared={source,hypothesis:true,staff:p.staff}
	const i=r.heads.findIndex(h=>h.id===p.head),k=r.links.headStem.findIndex(t=>t.headId===p.head&&t.stemId===p.stem)
	if(i<0||k<0)throw Error('Missing head incidence')
	const prior={head:r.heads[i],link:r.links.headStem[k]}
	r.heads[i]={...shared,id:p.head,x:p.x,y:p.y,stems:[p.stem],hollow:false,size:[0,0],pos:null,duration:null,alternatives:[]}
	r.links.headStem[k]={headId:p.head,stemId:p.stem,contact:'gap',hypothesis:true}
	const signal={...shared,heads:[p.head],stems:[p.stem],proof:p}
	r.signals.push({...signal,kind:'atribuire-ambiguă',prior})
	if(p.flag!=null)r.signals.push({...signal,kind:'steag-ambiguu',flags:2,items:[{kind:'trăsătură',id:p.flag}]})
}
module.exports={candidates,apply}
