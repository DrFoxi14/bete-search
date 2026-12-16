'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {retire}=require('./pen-competing')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	for(const s of r.stems){
		if(s.heads.length!==2||s.beams.length||s.beamCount||!s.headPoint||!s.freePoint||s.alternatives?.length)continue
		const hs=s.heads.map(i=>r.heads.find(q=>q.id===i))
		if(hs.some(h=>!h||only(h.stems)!==s.id||h.staff!==s.staff||!only(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===h.id))))continue
		if(r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i))))continue
		if(Object.entries(r.links).some(([k,arr])=>k!=='headStem'&&Array.isArray(arr)&&arr.some(t=>
			s.heads.includes(t.head)||s.heads.includes(t.headId)||t.stem===s.id||t.stemId===s.id)))continue
		const [a,b]=hs.map(h=>only(g.masses.filter(m=>m.x===h.x&&m.y===h.y)))
		if(!a||!b||a===b||[a,b].some(m=>!m.runs.length||r.symbols.some(t=>t.masses?.includes(m.id))))continue
		const shared=a.nodes.filter(i=>b.nodes.includes(i))
		const shaft=e=>edges.get(e.id).some(k=>s.lineIds.includes(k))
		const joint=only(shared.filter(i=>at.get(i)?.some(shaft)))
		if(joint===undefined)continue
		// Each internal edge is incident at both shared ports.
		const core=[...new Set(shared.flatMap(i=>at.get(i)||[]).filter(e=>e.a!==e.b&&shared.includes(e.a)&&shared.includes(e.b)&&
			e.a!==joint&&e.b!==joint&&at.get(e.a).length===1&&at.get(e.b).length===1))]
		if(!only(core))continue
		const ports=[...new Set([...a.nodes,...b.nodes])]
		const base=only(ports.filter(i=>xy(g.nodes[i]).join()===s.headPoint.join()))
		if(base===undefined)continue
		const reach=only(at.get(base)?.filter(e=>shaft(e)&&other(e,base)===joint)||[])
		const tip=only(at.get(base)?.filter(e=>shaft(e)&&xy(g.nodes[other(e,base)]).join()===s.freePoint.join())||[])
		if(!reach||!tip||at.get(other(tip,base)).length!==1)continue
		const es=[tip,reach,...core],pts=[...pixels(a),...pixels(b),...es.flatMap(e=>e.points)]
		if(!pts.every(ink)||es.some(e=>claimed.has(e.id)||!supported([e],g.nodes,im)))continue
		const left=Math.min(...pts.map(U)),right=Math.max(...pts.map(U))
		const next=r.heads.filter(h=>h.staff===s.staff&&!s.heads.includes(h.id)&&U(xy(h))>=left).sort((a,b)=>U(xy(a))-U(xy(b)))
		const target=next[0]
		if(!target||target.stems.length!==1||U(xy(target))<=right||next[1]&&U(xy(target))===U(xy(next[1])))continue
		if(r.barlines.some(t=>t.staves.includes(s.staff)&&left<=t.U&&t.U<=U(xy(target)))||r.links.accidentalHead.some(t=>t.head===target.id))continue
		out.push({form:'flat',heads:s.heads.slice(),stem:s.id,staff:s.staff,masses:[a.id,b.id],joint,edges:es.map(e=>e.id),target:target.id})
	}
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(q=>q.kind==='trăsătură').map(q=>q.id)))
	const pool=r.unexplained.filter(t=>t.kind==='trăsătură'&&!used.has(t.id)&&t.assignedStem==null&&t.edges?.length&&t.touches&&
		['heads','stems','barlines','beams','masses'].every(k=>!t.touches[k].length)&&!t.edges.some(i=>claimed.has(i)))
	for(const s of r.symbols.filter(s=>s.kind==='pauză-optime'&&s.edges?.length===3)){
		const st=r.staves.find(t=>t.id===s.staff),es=s.edges.map(i=>g.edges[i])
		const f=only([es[0].a,es[0].b].filter(i=>es.every(e=>e.a===i||e.b===i)))
		if(!st||f===undefined||!supported(es,g.nodes,im))continue
		for(const bridge of at.get(f).filter(e=>!es.includes(e))){
			const v=other(bridge,f)
			const arms=at.get(v).filter(e=>at.get(other(e,v)).length===1)
			if(arms.length!==3||at.get(v).length!==5||g.nodes[v].masses.length)continue
			const row=only(st.rows.filter(q=>at.get(v).filter(e=>!arms.includes(e)).every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))))
			if(!row)continue
			const signature=(i,list)=>{
				const pair=only(g.nodes[i].through.filter(p=>p.every(k=>list.some(e=>e.id===k))))
				if(!pair)return
				const side=e=>{
					const p=xy(g.nodes[other(e,i)])
					return Math.sign(V(p)-row.a-row.b*U(p))
				}
				const tips=list.filter(e=>pair.includes(e.id))
				if(side(tips[0])*side(tips[1])<0)return side(list.find(e=>!pair.includes(e.id)))
			}
			if(!signature(f,es)||signature(f,es)!==signature(v,arms))continue
			const strokes=pool.filter(t=>only(t.staves)===st.id&&t.edges.every(i=>arms.some(e=>e.id===i)))
			const ids=strokes.flatMap(t=>t.edges)
			if(ids.length!==arms.length||!arms.every(e=>ids.includes(e.id))||!supported([...arms,bridge],g.nodes,im))continue
			out.push({form:'rest',staff:s.staff,edges:ids,bridge:bridge.id,neighbor:s.id,strokes:strokes.map(t=>t.id)})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.edges.some(i=>q.edges.includes(i))||q.heads?.includes(p.target))))
}
function apply(input,p){
	const source='pen-flat-ports',r=input.relations
	if(p.form==='rest')return require('./pen-row-echo').apply(input,p,source)
	const prior=retire(r,{heads:p.heads,stems:[p.stem]})
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,source,kind:'bemol',staff:p.staff,edges:p.edges,masses:p.masses,strokes:[],hypothesis:true,duration:null})
	r.links.accidentalHead.push({symbol:id,head:p.target,staff:p.staff,hypothesis:true,contact:'prefix'})
	r.signals.push({source,kind:'atribuire-ambiguă',staff:p.staff,symbol:id,heads:[],stems:[],proof:p,prior,
		readings:['bemol','acord','neatribuit'],hypothesis:true})
}
module.exports={candidates,apply}
