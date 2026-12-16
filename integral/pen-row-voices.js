'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {parts}=require('./pen-rest-junction')
const only=xs=>xs.length===1?xs[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates(input,im){
	const {res,relations:r}=input,g=res.graph,{at,edges}=primitives(res),out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	for(const {st,group,es,free,forks,joints} of parts(input,im)){
		const f=only(forks)
		if(f===undefined||free.length!==3||joints.size!==1||!joints.has(f)||!es.every(e=>e.a===f||e.b===f))continue
		const mid=joints.get(f)
		if(mid!==st.rows.length-1-mid||g.nodes[f].through.some(pair=>pair.some(i=>es.includes(g.edges[i]))))continue
		const lines=es.map(e=>only(edges.get(e.id).filter(k=>!st.rows.some(row=>row.lineIds.includes(k)))))
		if(lines.includes(undefined)||new Set(lines).size!==es.length)continue
		const bands=free.map(i=>xy(g.nodes[i])).map(p=>st.rows.filter(row=>V(p)>row.a+row.b*U(p)).length)
		if(bands.filter(i=>i===mid).length!==2||bands.filter(i=>i===mid+1).length!==1)continue
		const us=es.flatMap(e=>e.points.map(U))
		if(r.barlines.some(b=>b.staves.includes(st.id)&&Math.min(...us)<=b.U&&b.U<=Math.max(...us)))continue
		out.push({form:'rest',staff:st.id,fork:f,edges:es.map(e=>e.id),strokes:group.map(t=>t.id)})
	}
	const busy=new Set([...r.symbols,...r.unexplained].flatMap(t=>t.edges||[]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(q=>q.kind+':'+q.id)))
	const free=t=>!used.has(t.kind+':'+t.id)&&t.touches&&['heads','stems','barlines','beams'].every(k=>!t.touches[k].length)
	for(const t of r.unexplained){
		if(t.kind!=='trăsătură'||t.class!=='candidat-tijă'||t.assignedStem!=null||!free(t))continue
		const st=r.staves.find(q=>q.id===only(t.staves))
		if(!st)continue
		const es=t.edges.map(i=>g.edges[i]),vs=[...new Set(es.flatMap(e=>[e.a,e.b]))]
		const incident=v=>at.get(v).filter(e=>es.includes(e))
		const ends=vs.filter(v=>incident(v).length===1)
		if(ends.length!==2||vs.some(v=>g.nodes[v].masses.length)||!supported(es,g.nodes,im))continue
		const rows=e=>st.rows.flatMap((row,i)=>edges.get(e.id).some(k=>row.lineIds.includes(k))?[i]:[])
		for(const v of vs){
			const shaft=incident(v)
			if(shaft.length!==2||!g.nodes[v].through.some(pair=>shaft.every(e=>pair.includes(e.id))))continue
			const arm=only(at.get(v).filter(e=>!es.includes(e)))
			if(!arm||busy.has(arm.id))continue
			const joint=other(arm,v),next=only(at.get(joint).filter(e=>e!==arm&&g.nodes[joint].through.some(pair=>pair.includes(e.id)&&pair.includes(arm.id))))
			if(!next||busy.has(next.id)||at.get(other(next,joint)).length!==1||!supported([arm,next],g.nodes,im))continue
			const row=only(at.get(joint).filter(e=>e!==arm&&e!==next).flatMap(rows))
			if(row===undefined)continue
			const anchor=only(shaft.map(e=>other(e,v)).filter(i=>at.get(i).some(e=>!es.includes(e)&&rows(e).includes(row))))
			const tip=only(shaft.map(e=>other(e,v)).filter(i=>ends.includes(i)))
			if(anchor===undefined||tip===undefined||anchor===tip)continue
			const base=ends.find(i=>i!==tip)
			if(at.get(base).length!==1||at.get(tip).length!==1)continue
			const direction=Math.sign(V(xy(g.nodes[base]))-V(xy(g.nodes[tip])))
			if(!direction||!vs.some(i=>at.get(i).some(e=>!es.includes(e)&&rows(e).includes(row+direction))))continue
			const u=U(xy(g.nodes[base])),bounds=[...r.barlines.filter(b=>b.staves.includes(st.id)).map(b=>b.U),
				...r.stems.filter(s=>s.staff===st.id&&s.headPoint).map(s=>U(s.headPoint))]
			const lo=Math.max(...bounds.filter(x=>x<u)),hi=Math.min(...bounds.filter(x=>x>u))
			if(!Number.isFinite(lo)||!Number.isFinite(hi))continue
			const masses=r.unexplained.filter(q=>q.kind==='masă'&&only(q.staves)===st.id&&free(q)&&!q.class).map(q=>g.masses[q.id])
				.filter(m=>!m.nodes.length&&m.runs.length&&pixels(m).every(p=>ink(p)&&lo<U(p)&&U(p)<hi&&(V(p)-V(xy(g.nodes[base])))*direction>0))
			const m=only(masses)
			if(!m||r.symbols.some(q=>q.masses?.includes(m.id))||r.heads.some(h=>h.x===m.x&&h.y===m.y))continue
			const paper=sampled({points:[xy(g.nodes[base]),xy(m)]}).points.filter(p=>!ink(p))
			if(!paper.length)continue
			out.push({form:'note',staff:st.id,shaft:t.id,base,tip,mass:m.id,arm:[arm.id,next.id],paper,
				edges:[...t.edges,arm.id,next.id],lineIds:t.lineIds.filter(k=>!st.rows.some(q=>q.lineIds.includes(k)))})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.edges.some(i=>q.edges.includes(i))||p.mass!=null&&p.mass===q.mass)))
}
function apply({res,relations:r},p){
	const next=a=>1+Math.max(-1,...a.map(t=>t.id))
	const shared={hypothesis:true,source:'pen-row-voices',staff:p.staff}
	if(p.form==='rest'){
		const id=next(r.symbols)
		r.symbols.push({...shared,id,kind:'pauză-optime',edges:p.edges,strokes:p.strokes,masses:[],duration:null})
		r.signals.push({...shared,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof:p})
		return
	}
	const kind='trăsătură',id=next(r.stems),head=next(r.heads),flag=next(r.unexplained)
	const shaft=r.unexplained.find(t=>t.kind===kind&&t.id===p.shaft)
	const mass=r.unexplained.find(t=>t.kind==='masă'&&t.id===p.mass)
	const prior=structuredClone({shaft,mass})
	shaft.assignedStem=id
	mass.touches.heads.push(head)
	const g=res.graph,a=g.nodes[p.base],b=g.nodes[p.tip],m=g.masses[p.mass]
	r.stems.push({...shared,id,heads:[head],lineIds:p.lineIds,beams:[],beamCount:0,alternatives:[],
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:xy(a),freePoint:xy(b)})
	r.heads.push({...shared,id:head,x:m.x,y:m.y,size:[0,0],stems:[id],duration:null,pos:null,alternatives:[{fill:'unresolved'}]})
	r.links.headStem.push({stemId:id,headId:head,contact:'gap',hypothesis:true})
	r.unexplained.push({...shared,id:flag,kind,edges:p.arm,staves:[p.staff],lineIds:[...new Set(p.arm.flatMap(i=>g.edges[i].lineIds))],
		touches:{stems:[id],heads:[],barlines:[],rows:[],masses:[],beams:[],strokes:[]}})
	r.signals.push({...shared,kind:'steag-ambiguu',heads:[head],stems:[id],flags:1,
		items:[{kind,id:flag}],proof:p,prior,readings:['fără steag','un steag']})
}
module.exports={candidates,apply}
