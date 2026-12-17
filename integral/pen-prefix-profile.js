'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {retire}=require('./pen-competing')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=p=>[p.x,p.y]
// Contract just the connected branching vertices of one carrier inside
// the mass. A cycle or two arms returning to one port are not a fork.
function fork(root,m,shaft,at){
	const vertices=new Set([root]),tree=new Set(),arms=[]
	const branches=v=>(at.get(v)||[]).filter(shaft)
	if(!m.nodes.includes(root)||branches(root).length<3)return
	for(const v of vertices)for(const e of branches(v)){
		const w=other(e,v)
		if(w===v)return
		if(m.nodes.includes(w)&&branches(w).length>=3){
			tree.add(e)
			vertices.add(w)
		}else arms.push({e,w})
	}
	if(tree.size!==vertices.size-1||arms.length!==4||new Set(arms.map(t=>t.w)).size!==arms.length)return
	return {vertices:[...vertices],edges:[...tree,...arms.map(t=>t.e)]}
}
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const linked=id=>r.links.accidentalHead.some(q=>q.head===id||q.headId===id)
	for(const s of r.stems){
		if(s.beams.length||s.beamCount||!s.headPoint||s.heads.length!==1)continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h||only(h.stems)!==s.id||h.staff!==s.staff||!Number.isFinite(h.pos)||linked(h.id))continue
		if(r.signals.some(q=>(q.heads?.includes(h.id)||q.stems?.includes(s.id))&&
			(q.kind!=='umplere-ambiguă'||q.source||q.stems?.some(i=>i!==s.id)||q.heads?.some(i=>i!==h.id))))continue
		const m=only(g.masses.filter(q=>q.x===h.x&&q.y===h.y))
		if(!m||!m.runs.length||r.symbols.some(t=>t.masses?.includes(m.id)))continue
		const root=only(m.nodes.filter(v=>g.nodes[v].x===s.headPoint[0]&&g.nodes[v].y===s.headPoint[1]))
		if(root===undefined)continue
		const f=fork(root,m,e=>edges.get(e.id).some(i=>s.lineIds.includes(i)),at)
		if(!f||f.edges.some(e=>r.symbols.some(t=>t.edges?.includes(e.id)))||!supported(f.edges,g.nodes,im))continue
		const body=pixels(m)
		if(!body.every(([x,y])=>im.v[y*im.width+x]))continue
		const us=[...body,...f.edges.flatMap(e=>e.points)].map(U),left=Math.min(...us),right=Math.max(...us)
		const next=r.heads.filter(q=>q!==h&&q.staff===s.staff&&U(xy(q))>=left).sort((a,b)=>U(xy(a))-U(xy(b)))
		const target=next[0]
		if(!target||target.pos!==h.pos||target.stems.length!==1||linked(target.id)||U(xy(target))<=right||
			next[1]&&U(xy(target))===U(xy(next[1])))continue
		if(r.barlines.some(b=>b.staves.includes(s.staff)&&b.U>=left&&b.U<=U(xy(target))))continue
		out.push({staff:s.staff,head:h.id,stem:s.id,mass:m.id,root,vertices:f.vertices,edges:f.edges.map(e=>e.id),target:target.id,step:h.pos})
	}
	const disjoint=out.filter(p=>!out.some(q=>q!==p&&(q.target===p.target||q.target===p.head||q.head===p.target||
		q.mass===p.mass||q.edges.some(i=>p.edges.includes(i)))))
	return disjoint.flatMap(p=>{
		const peers=disjoint.filter(q=>q.staff===p.staff&&q.step!==p.step).map(q=>q.head)
		return peers.length?[{...p,peers}]:[]
	})
}
function apply({relations:r},p){
	const prior=retire(r,{heads:[p.head],stems:[p.stem]}),source='pen-prefix-profile'
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,source,kind:'alterație-nedeterminată',staff:p.staff,edges:p.edges,masses:[p.mass],strokes:[],hypothesis:true,duration:null})
	r.links.accidentalHead.push({symbol:id,head:p.target,staff:p.staff,hypothesis:true,contact:'prefix'})
	r.signals.push({source,kind:'atribuire-ambiguă',symbol:id,staff:p.staff,heads:[],stems:[],prior,proof:p,
		readings:['alterație','notă repetată','alt semn'],hypothesis:true})
}
module.exports={fork,candidates,apply}
