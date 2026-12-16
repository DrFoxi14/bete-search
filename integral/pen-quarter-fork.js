'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],next=(e,n)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură')
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	for(const st of r.staves){
		const row=e=>only(st.rows.flatMap((t,i)=>edges.get(e.id).some(k=>t.lineIds.includes(k))?[i]:[]))
		const contacts=n=>[...new Set(arms(n).map(row).filter(k=>k!=null))]
		const band=n=>st.rows.filter(t=>n.x*r.frame.n[0]+n.y*r.frame.n[1]>t.a+t.b*U(n)).length
		const routes=(start,edge)=>{
			const path=[edge],points=[start,next(edge,start)]
			while(!leaf(points.at(-1))){
				const n=points.at(-1)
				if(n.masses.length||points.indexOf(n)!==points.length-1)return
				const available=arms(n).filter(e=>e!==path.at(-1)&&row(e)==null)
				const e=only(available)
				if(!e&&n.degree===2&&row(path.at(-1))==null&&contacts(n).length)break
				if(!e||!contacts(n).length&&n.degree!==2)return
				path.push(e)
				points.push(next(e,n))
			}
			return {path,points}
		}
		function emit(path,prior){
			const ids=path.map(e=>e.id)
			if(new Set(ids).size!==ids.length||!supported(path,g.nodes,im))return
			const parts=strokes.filter(t=>t.edges.some(i=>ids.includes(i)))
			if(!parts.length||parts.some(t=>!t.staves.includes(st.id)||t.class||used.has(t.id)||t.edges.some(i=>!ids.includes(i))))return
			if(r.symbols.some(t=>t.edges?.some(i=>ids.includes(i))))return
			const us=path.flatMap(e=>[U(g.nodes[e.a]),U(g.nodes[e.b])])
			if(r.barlines.some(b=>b.staves.includes(st.id)&&Math.min(...us)<=b.U&&b.U<=Math.max(...us)))return
			out.push({staff:st.id,edges:ids,strokes:parts.map(t=>t.id),...(prior?{stem:prior.id,head:prior.heads[0]}:{})})
		}
		for(const f of g.nodes.filter(n=>n.degree===3&&!n.masses.length)){
			const tip=only(arms(f).filter(e=>leaf(next(e,f))))
			if(!tip)continue
			const k=band(f)
			if(!k||k>=st.rows.length-1||band(next(tip,f))!==k)continue
			const branches=arms(f).filter(e=>e!==tip)
			if(!f.through.length){
				const paths=branches.map(e=>routes(f,e))
				if(paths.some(p=>!p))continue
				const upper=only(paths.filter(p=>p.points.slice(1).some(n=>contacts(n).includes(k-1))))
				const lower=only(paths.filter(p=>p.points.slice(1).flatMap(contacts)[0]===k))
				if(!upper||!lower||upper===lower)continue
				const walk=lower.points.slice(1,-1).flatMap(contacts)
				if(walk.join()!==[k,k+1,k+1].join()||[...new Set(upper.points.slice(1).flatMap(contacts))].join()!==String(k-1))continue
				const after=lower.path.slice(lower.points.findIndex((n,i)=>i>0&&contacts(n).includes(k)))
				if(!after.length||!edges.get(after[0].id).some(i=>after.every(q=>edges.get(q.id).includes(i))))continue
				emit([tip,...upper.path,...lower.path])
			}else{
				const back=only(branches.filter(e=>f.through.some(p=>p.includes(tip.id)&&p.includes(e.id))))
				if(!back)continue
				const front=branches.find(e=>e!==back),a=next(back,f),b=next(front,f)
				if(a.degree!==3||b.degree!==3||!contacts(a).includes(k-1)||!contacts(b).includes(k))continue
				const hook=only(arms(a).filter(e=>e!==back&&row(e)==null))
				const turn=only(arms(b).filter(e=>e!==front&&row(e)==null))
				if(!hook||!turn)continue
				const x=next(hook,a),y=next(turn,b)
				const loop=(n,e,i)=>{
					const rest=arms(n).filter(q=>q!==e)
					if(rest.length!==2||next(rest[0],n)!==next(rest[1],n)||!rest.some(q=>row(q)===i))return
					return rest
				}
				const first=loop(x,hook,k-1),last=loop(y,turn,k)
				if(!first||!last)continue
				const root=next(first[0],x)
				const shaft=only(arms(root).filter(e=>!first.includes(e)&&leaf(next(e,root))))
				if(!shaft)continue
				const end=next(shaft,root)
				const s=only(r.stems.filter(t=>t.staff===st.id&&!t.beams.length&&!t.beamCount&&t.headPoint?.[0]===root.x&&
					t.headPoint[1]===root.y&&t.freePoint?.[0]===end.x&&t.freePoint[1]===end.y))
				if(!s||!r.heads.some(h=>h.id===only(s.heads)&&only(h.stems)===s.id&&h.hollow===true))continue
				if(r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.includes(s.heads[0])))continue
				emit([shaft,...first,hook,back,tip,front,turn,...last],s)
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply({relations:r},p){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),source='pen-quarter-fork'
	const signal={source,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof:p,hypothesis:true}
	if(p.stem!=null){
		signal.prior={head:r.heads.find(h=>h.id===p.head),stem:r.stems.find(s=>s.id===p.stem),
			links:r.links.headStem.filter(t=>t.stemId===p.stem)}
		r.heads=r.heads.filter(h=>h.id!==p.head)
		r.stems=r.stems.filter(s=>s.id!==p.stem)
		r.links.headStem=r.links.headStem.filter(t=>t.stemId!==p.stem)
	}
	r.symbols.push({id,source,staff:p.staff,kind:'pauză-pătrime',edges:p.edges,strokes:p.strokes,masses:[],
		competingNote:p.stem!=null,hypothesis:true,duration:null})
	r.signals.push(signal)
}
module.exports.apply=apply
