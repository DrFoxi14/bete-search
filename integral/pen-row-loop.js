'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {retire}=require('./pen-competing')
const echo=require('./pen-row-echo')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const masses=new Set(r.symbols.flatMap(t=>t.masses||[]))
	const leaf=v=>at.get(v)?.length===1
	const valid=es=>es.every(e=>!reserved.has(e.id)&&supported([e],g.nodes,im))
	const validMass=m=>!masses.has(m.id)&&m.runs.length&&pixels(m).every(ink)
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.alternatives?.length)continue
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(t=>t.id===s.staff)
		if(!st||h?.staff!==s.staff||only(h.stems)!==s.id||!only(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===h.id)))continue
		if(Object.entries(r.links).some(([k,arr])=>k!=='headStem'&&Array.isArray(arr)&&arr.some(t=>
			t.head===h.id||t.headId===h.id||t.stem===s.id||t.stemId===s.id)))continue
		if(r.signals.some(t=>(t.stems?.includes(s.id)||t.heads?.includes(h.id))&&!(t.kind==='umplere-ambiguă'&&only(t.stems)===s.id&&only(t.heads)===h.id)))continue
		const m=only(g.masses.filter(q=>q.x===h.x&&q.y===h.y))
		if(!m||!validMass(m))continue
		const a=only(m.nodes.filter(v=>xy(g.nodes[v]).join()===s.headPoint.join()))
		if(a===undefined)continue
		const first=only(at.get(a).filter(e=>leaf(other(e,a))&&xy(g.nodes[other(e,a)]).join()===s.freePoint.join()))
		if(!first)continue
		const next=r.heads.filter(q=>q.staff===s.staff&&U(xy(q))>U(xy(h))).sort((x,y)=>U(xy(x))-U(xy(y)))
		const target=next[0]
		if(!target||target.stems.length!==1||next[1]&&U(xy(next[1]))===U(xy(target))||r.links.accidentalHead.some(q=>q.head===target.id))continue
		for(const bridge of at.get(a)){
			const b=other(bridge,a)
			if(m.nodes.includes(b)||at.get(b).length!==3)continue
			const row=only(st.rows.filter(q=>edges.get(bridge.id).some(i=>q.lineIds.includes(i))))
			if(!row)continue
			const leg=only(at.get(b).filter(e=>!edges.get(e.id).some(i=>row.lineIds.includes(i))))
			if(!leg)continue
			const c=other(leg,b)
			if(at.get(c).length!==3||m.nodes.includes(c))continue
			const back=only(at.get(c).filter(e=>m.nodes.includes(other(e,c))&&other(e,c)!==a))
			const last=only(at.get(c).filter(e=>e!==leg&&e!==back&&leaf(other(e,c))))
			if(!back||!last)continue
			const side=p=>V(p)-row.a-row.b*U(p)
			if(side(s.freePoint)*side(xy(g.nodes[other(last,c)]))>=0)continue
			const es=[first,bridge,leg,back,last],points=[...pixels(m),...es.flatMap(e=>e.points)]
			if(!valid(es)||points.some(p=>U(p)>=U(xy(target))))continue
			if(r.barlines.some(t=>t.staves.includes(s.staff)&&t.U>=Math.min(...points.map(U))&&t.U<=U(xy(target))))continue
			out.push({form:'natural',staff:s.staff,head:h.id,stem:s.id,mass:m.id,edges:es.map(e=>e.id),target:target.id})
		}
	}
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(q=>q.kind==='trăsătură').map(q=>q.id)))
	const strokes=new Map(r.unexplained.filter(t=>t.kind==='trăsătură'&&t.assignedStem==null&&!used.has(t.id)&&t.edges?.length&&
		t.touches&&['heads','stems','barlines','beams'].every(k=>!t.touches[k].length)).map(t=>[t.id,t]))
	const bodies=[]
	for(const t of strokes.values()){
		const ids=t.touches.strokes
		if(ids.length!==4||Math.min(...ids)!==t.id||!ids.every(i=>strokes.has(i)))continue
		const body=ids.flatMap(i=>strokes.get(i).edges),es=body.map(i=>g.edges[i])
		const point=only([...new Set(es.flatMap(e=>[e.a,e.b]))].filter(v=>es.every(e=>e.a===v||e.b===v)))
		if(point===undefined||!es.every(e=>leaf(other(e,point)))||at.get(point).length!==es.length)continue
		const m=g.masses[only(g.nodes[point].masses)]
		if(!m||!validMass(m)||!valid(es)||!edges.get(body[0]).some(i=>body.every(j=>edges.get(j).includes(i))))continue
		bodies.push({ids,body,point,mass:m.id})
	}
	for(const t of strokes.values()){
		const branch=strokes.get(only(t.touches.strokes.filter(i=>i!==t.id)))
		const st=r.staves.find(q=>q.id===only(t.staves))
		if(!branch||!st||only(branch.staves)!==st.id||!bodies.length)continue
		const es=t.edges.map(i=>g.edges[i]),arm=branch.edges.map(i=>g.edges[i])
		const vs=[...new Set(es.flatMap(e=>[e.a,e.b]))],ends=vs.filter(leaf)
		const joint=only(vs.filter(v=>arm.some(e=>e.a===v||e.b===v)))
		if(joint===undefined||ends.length!==2||!valid(es)||!valid(arm))continue
		const line=only(edges.get(t.edges[0]).filter(i=>t.edges.every(j=>edges.get(j).includes(i))&&!st.rows.some(q=>q.lineIds.includes(i))))
		if(line===undefined||vs.some(v=>!leaf(v)&&!g.nodes[v].through.some(pair=>pair.every(i=>t.edges.includes(i)))))continue
		const tip=only(at.get(joint).filter(e=>es.includes(e)).map(e=>other(e,joint)).filter(leaf))
		if(tip===undefined)continue
		const anchor=other(at.get(joint).find(e=>es.includes(e)&&other(e,joint)!==tip),joint)
		const elbow=other(arm.find(e=>e.a===joint||e.b===joint),joint)
		const bridge=only(at.get(anchor).filter(e=>other(e,anchor)===elbow&&g.nodes[anchor].through.some(pair=>pair.includes(e.id)&&
			at.get(anchor).some(q=>q!==e&&pair.includes(q.id)&&st.rows.some(row=>edges.get(q.id).some(k=>row.lineIds.includes(k)))))))
		if(!bridge||!supported([bridge],g.nodes,im)||!g.nodes[elbow].through.some(pair=>pair.every(i=>branch.edges.includes(i))))continue
		const base=ends.find(v=>v!==tip),a=xy(g.nodes[base]),u=U(a)
		const bounds=[...r.barlines.filter(b=>b.staves.includes(st.id)).map(b=>b.U),...r.heads.filter(h=>h.staff===st.id).map(h=>U(xy(h)))]
		const lo=Math.max(...bounds.filter(x=>x<u)),hi=Math.min(...bounds.filter(x=>x>u))
		if(!Number.isFinite(lo)||!Number.isFinite(hi))continue
		const dir=Math.sign(V(a)-V(xy(g.nodes[tip])))
		const h=only(bodies.filter(h=>[...pixels(g.masses[h.mass]),...h.body.flatMap(i=>g.edges[i].points)].every(p=>lo<U(p)&&U(p)<hi&&(V(p)-V(a))*dir>0)))
		if(!h)continue
		const paper=sampled({points:[a,xy(g.nodes[h.point])]}).points.filter(p=>!ink(p))
		if(paper.length)out.push({...h,form:'note',staff:st.id,shaft:t.id,flag:branch.id,base,tip,arm:branch.edges,paper,
			bridge:bridge.id,edges:[...t.edges,...branch.edges,...h.body],lineIds:[line]})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.mass===q.mass||p.target===q.head&&p.target!=null||p.edges.some(i=>q.edges.includes(i)))))
}
function apply(input,p){
	const r=input.relations,source='pen-row-loop'
	if(p.form==='note'){
		echo.apply(input,p,source)
		return
	}
	const prior=retire(r,{heads:[p.head],stems:[p.stem]})
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,source,kind:'becar',staff:p.staff,edges:p.edges,masses:[p.mass],strokes:[],hypothesis:true,duration:null})
	r.links.accidentalHead.push({symbol:id,head:p.target,staff:p.staff,hypothesis:true,contact:'prefix'})
	r.signals.push({source,kind:'atribuire-ambiguă',staff:p.staff,symbol:id,heads:[],stems:[],proof:p,prior,
		readings:['becar','notă','neatribuit'],hypothesis:true})
}
module.exports={candidates,apply}
