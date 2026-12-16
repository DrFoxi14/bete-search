'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const {parts}=require('./pen-rest-junction')
const only=xs=>xs.length===1?xs[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
const vertices=es=>[...new Set(es.flatMap(e=>[e.a,e.b]))]
function candidates(input,im){
	const {res,relations:r}=input,g=res.graph,{at,edges}=primitives(res),out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	for(const {st,group,es,free,forks,joints} of parts(input,im)){
		const f=only(forks)
		if(f===undefined||free.length!==4||joints.size!==1||!joints.has(f)||!es.every(e=>e.a===f||e.b===f))continue
		const adjacent=at.get(f).filter(e=>!es.includes(e)).map(e=>other(e,f))
		const rest=only(r.symbols.filter(s=>s.staff===st.id&&s.kind==='pauză-optime'&&s.edges?.length&&
			adjacent.some(v=>s.edges.every(i=>[g.edges[i].a,g.edges[i].b].includes(v)))))
		if(rest&&supported(rest.edges.map(i=>g.edges[i]),g.nodes,im))out.push({form:'rest',staff:st.id,fork:f,neighbor:rest.id,edges:es.map(e=>e.id),strokes:group.map(t=>t.id)})
	}
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(q=>q.kind==='trăsătură').map(q=>q.id)))
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	for(const st of r.staves){
		const pool=r.unexplained.filter(t=>t.kind==='trăsătură'&&only(t.staves)===st.id&&!used.has(t.id)&&
			t.assignedStem==null&&t.edges?.length&&!t.edges.some(i=>claimed.has(i))&&t.touches&&
			['heads','stems','barlines','beams','masses'].every(k=>!t.touches[k].length))
		const strokes=new Map(pool.map(t=>[t.id,t]))
		const rows=e=>st.rows.flatMap((row,i)=>edges.get(e.id).some(k=>row.lineIds.includes(k))?[i]:[])
		const carrier=es=>only(edges.get(es[0].id).filter(k=>!st.rows.some(row=>row.lineIds.includes(k))&&es.every(e=>edges.get(e.id).includes(k))))
		const bodies=[]
		for(const t of pool){
			const ids=t.touches.strokes
			if(ids.length!==3||Math.min(...ids)!==t.id||!ids.every(i=>strokes.has(i)))continue
			const body=ids.flatMap(i=>strokes.get(i).edges),es=body.map(i=>g.edges[i])
			if(carrier(es)===undefined)continue
			const vs=vertices(es),point=only(vs.filter(v=>at.get(v).filter(e=>es.includes(e)).length===3))
			if(point===undefined||vs.length!==es.length+1||vs.filter(v=>at.get(v).length===1).length!==3)continue
			const exterior=vs.flatMap(v=>at.get(v).filter(e=>!es.includes(e)))
			if(exterior.length!==2||!rows(exterior[0]).some(i=>rows(exterior[1]).includes(i))||!supported(es,g.nodes,im))continue
			bodies.push({body,point,ids})
		}
		if(!bodies.length)continue
		const bounds=[...r.barlines.filter(b=>b.staves.includes(st.id)).map(b=>b.U),
			...r.stems.filter(s=>s.staff===st.id&&s.headPoint).map(s=>U(s.headPoint))]
		for(const t of pool){
			const branch=strokes.get(only(t.touches.strokes.filter(i=>i!==t.id)))
			if(!branch)continue
			const es=t.edges.map(i=>g.edges[i]),vs=vertices(es),line=carrier(es)
			const arm=branch.edges.map(i=>g.edges[i]),joint=only(vertices(arm).filter(v=>vs.includes(v)))
			if(joint===undefined||line===undefined||!supported(es,g.nodes,im)||!supported(arm,g.nodes,im))continue
			const incident=v=>at.get(v).filter(e=>es.includes(e))
			const ends=vs.filter(v=>at.get(v).length===1)
			if(ends.length!==2||vs.some(v=>!ends.includes(v)&&(incident(v).length!==2||!g.nodes[v].through.some(pair=>incident(v).every(e=>pair.includes(e.id))))))continue
			const tip=only(incident(joint).map(e=>other(e,joint)).filter(v=>ends.includes(v)))
			if(tip===undefined)continue
			const anchor=other(incident(joint).find(e=>other(e,joint)!==tip),joint)
			const rowIds=at.get(anchor).filter(e=>!es.includes(e)).flatMap(rows)
			if(!vertices(arm).some(v=>v!==joint&&at.get(v).some(e=>!arm.includes(e)&&rows(e).some(i=>rowIds.includes(i)))))continue
			const base=ends.find(i=>i!==tip),a=xy(g.nodes[base]),u=U(a)
			const lo=Math.max(...bounds.filter(x=>x<u)),hi=Math.min(...bounds.filter(x=>x>u))
			if(!Number.isFinite(lo)||!Number.isFinite(hi))continue
			const dir=Math.sign(V(a)-V(xy(g.nodes[tip])))
			const h=only(bodies.filter(h=>h.body.every(i=>g.edges[i].points.every(p=>lo<U(p)&&U(p)<hi&&(V(p)-V(a))*dir>0))))
			if(!h)continue
			const paper=sampled({points:[a,xy(g.nodes[h.point])]}).points.filter(p=>!ink(p))
			if(paper.length)out.push({...h,form:'note',staff:st.id,shaft:t.id,flag:branch.id,base,tip,arm:branch.edges,paper,
				edges:[...t.edges,...branch.edges,...h.body],lineIds:[line]})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.edges.some(i=>q.edges.includes(i))))
}
function apply({res,relations:r},p,source='pen-row-echo'){
	const next=a=>1+Math.max(-1,...a.map(t=>t.id))
	const shared={hypothesis:true,source,staff:p.staff}
	if(p.form==='rest'){
		const id=next(r.symbols)
		r.symbols.push({...shared,id,kind:'pauză-optime',edges:p.edges,strokes:p.strokes,masses:[],duration:null})
		r.signals.push({...shared,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof:p})
		return
	}
	const kind='trăsătură',id=next(r.stems),head=next(r.heads),flag=p.flag
	const shaft=r.unexplained.find(t=>t.kind===kind&&t.id===p.shaft)
	const body=r.unexplained.filter(t=>t.kind===kind&&p.ids.includes(t.id))
	const prior=structuredClone({shaft,body})
	shaft.assignedStem=id
	for(const t of body)t.touches.heads.push(head)
	const g=res.graph,a=g.nodes[p.base],b=g.nodes[p.tip],m=g.nodes[p.point]
	r.stems.push({...shared,id,heads:[head],lineIds:p.lineIds,beams:[],beamCount:0,alternatives:[],
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:xy(a),freePoint:xy(b)})
	r.heads.push({...shared,id:head,x:m.x,y:m.y,size:[0,0],stems:[id],duration:null,pos:null,alternatives:[{fill:'unresolved'}]})
	r.links.headStem.push({stemId:id,headId:head,contact:'gap',hypothesis:true})
	r.signals.push({...shared,kind:'steag-ambiguu',heads:[head],stems:[id],flags:1,
		items:[{kind,id:flag}],proof:p,prior,readings:['fără steag','un steag']})
}
module.exports={candidates,apply}
