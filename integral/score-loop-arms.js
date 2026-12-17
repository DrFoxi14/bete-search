'use strict'
const {boundaries,query}=require('./paper-chord-search')
const {pairs}=require('./page-split-cells')
const {opposed}=require('./score-sign-ports')
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
const {decode,rim}=require('./ink-paper-circuits')
const ends=e=>[e.a,e.b]
function arms(g,at,faces,frame,rows,im){
	const masses=[...new Set(faces.flatMap(f=>f.boundary.masses))]
	const ids=[...new Set(faces.flatMap(f=>f.boundary.edges))]
	const roots=new Set([...ids.flatMap(i=>ends(g.edges[i])),...masses.flatMap(i=>g.masses[i].nodes)])
	const incident=[...new Set([...roots].flatMap(i=>at[i]))]
	const tips=[...new Set(incident.flatMap(ends))].filter(i=>g.nodes[i].kind==='end')
	const edges=[...new Set([...ids,...tips.flatMap(i=>at[i].map(e=>e.id))])]
	if(!edges.length)return
	const es=edges.map(i=>g.edges[i]),extra=masses.map(i=>({a:es[0].a,b:es[0].a,points:pixels(g.masses[i])}))
	const external=incident.filter(e=>!edges.includes(e.id))
	if(external.some(e=>!e.lineIds.some(i=>rows.has(i)))||!continuous([...es,...extra],g.nodes,im))return
	const {d,n}=frame,U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
	for(const f of faces)for(const [y,x,z] of f.runs)for(const p of [{x,y},{x:z,y}]){
		left=Math.min(left,U(p))
		right=Math.max(right,U(p))
		top=Math.min(top,V(p))
		bottom=Math.max(bottom,V(p))
	}
	if(left>right)return
	const body={edges,masses,tips,faces:faces.map(t=>t.id)}
	const tails=opposed(g,body,frame,im)
	if(tails&&U(g.nodes[tails.roots[0]])<left&&U(g.nodes[tails.roots[1]])>right)
		return {...body,kind:'becar',tails}
	if(tails||tips.length!==1||V(g.nodes[tips[0]])>=top)return
	const [tip]=tips,[arm]=at[tip],root=arm.a+arm.b-tip
	if(U(g.nodes[root])>=left)return
	// A lone lower exit may be a second tail, even when indexed on a row.
	// Require a continuation of that same row across the incident vertex.
	for(const e of external)for(const v of ends(e)){
		if(!roots.has(v)||V(g.nodes[v])<=bottom)continue
		const delta=t=>U(g.nodes[t.a+t.b-v])-U(g.nodes[v])
		if(!at[v].some(t=>t!==e&&delta(t)*delta(e)<0&&
			t.lineIds.some(i=>rows.has(i)&&e.lineIds.includes(i))))return
	}
	return {...body,kind:'bemol',root}
}
function review(input,encoded,im){
	const {res:{graph:g},relations:r}=input,w=im.width
	const cells=boundaries(r,encoded,w)
	const pool=query(r,[...cells,...pairs(g,cells)],w).queries
	const at=g.nodes.map(()=>[]),open=[]
	for(const e of g.edges)for(const i of ends(e))at[i].push(e)
	const {d}=r.frame,U=p=>p.x*d[0]+p.y*d[1]
	for(const q of pool){
		if(r.links.accidentalHead.some(t=>t.head===q.head))continue
		const faces=[q.face].flat().map(i=>g.faces[i])
		const staff=r.staves.find(t=>t.id===q.staff)
		const rows=new Set(staff.rows.flatMap(y=>y.lineIds))
		const body=arms(g,at,faces,r.frame,rows,im)
		if(!body||r.symbols.some(s=>s.edges?.some(i=>body.edges.includes(i))||s.masses?.some(i=>body.masses.includes(i))))continue
		const h=r.heads.find(t=>t.id===q.head)
		if(h.stems.length!==1||!r.stems.some(s=>s.id===h.stems[0]&&s.staff===q.staff&&s.heads.includes(h.id)))continue
		const pts=body.edges.flatMap(i=>g.edges[i].points).concat(body.masses.flatMap(i=>pixels(g.masses[i])))
		let lo=Infinity,hi=-Infinity
		for(const [x,y] of pts){lo=Math.min(lo,U({x,y}));hi=Math.max(hi,U({x,y}))}
		if(hi>=U(h)||!r.heads.some(t=>t.staff===q.staff&&U(t)<lo))continue
		if(r.barlines.some(t=>t.staves.includes(q.staff)&&(!Number.isFinite(t.U)||lo<=t.U&&t.U<=U(h))))continue
		if(!faces.every(f=>{
			const path=decode(encoded[f.id].loops.find(t=>t.outer),w)
			return rim(path,w).every(k=>im.v[k])&&path.sides.every(s=>!im.v[Math.floor(s/4)])
		}))continue
		open.push({...body,staff:q.staff,head:q.head,stem:h.stems[0]})
	}
	const claims=[]
	for(const q of open){
		const peers=open.filter(t=>t.head===q.head)
		if(!peers.every(t=>t.kind===q.kind&&q.edges.every(i=>t.edges.includes(i))&&q.masses.every(i=>t.masses.includes(i))))continue
		if(open.some(t=>t.head!==q.head&&(t.edges.some(i=>q.edges.includes(i))||t.masses.some(i=>q.masses.includes(i)))))continue
		if(!claims.some(t=>t.head===q.head))claims.push(q)
	}
	return {claims,conditional:true,reconstructed:false}
}
function project(input,trial,source='loop-arms'){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	let id=1+Math.max(-1,...symbols.map(t=>t.id))
	for(const proof of trial.claims){
		const {head,stem,staff,kind,edges,masses}=proof
		if(!['becar','bemol'].includes(kind)&&!(source==='chord-ink'&&kind==='diez'&&proof.sources?.length===2&&
			proof.sources[0]!==proof.sources[1]&&proof.sources.every(i=>r.symbols.some(s=>s.id===i&&s.kind===kind)))||!r.heads.some(t=>t.id===head&&t.staff===staff&&t.stems.includes(stem))||
			!r.stems.some(t=>t.id===stem&&t.staff===staff&&t.heads.includes(head))||accidentalHead.some(t=>t.head===head)||
			symbols.some(s=>s.edges?.some(i=>edges.includes(i))||s.masses?.some(i=>masses.includes(i))))
			throw Error('Stale loop arms')
		symbols.push({id,staff,kind,source,edges,masses,strokes:[],hypothesis:true,sharedInk:true,proof})
		accidentalHead.push({symbol:id++,head,staff,source,contact:'loop',hypothesis:true,proof})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={arms,review,project}
