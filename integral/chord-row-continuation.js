'use strict'
const {supports}=require('./chord-ink-search')
const {forSigns}=require('./beam-head-staff')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
// At a staff crossing keep both staff arms in the witness. The same
// line identifier may be attached to all four arms of the junction.
function passage(g,at,v,arrival,line,rows,U){
	if(at[v].length!==4)return
	const center=g.nodes[v]
	const around=at[v].map(edge=>{
		const points=edge.a===v?edge.points:edge.points.slice().reverse()
		const p=points.find(([x,y])=>x!==center.x||y!==center.y)
		return {edge,angle:p?Math.atan2(p[1]-center.y,p[0]-center.x):null}
	}).sort((a,b)=>a.angle-b.angle)
	if(around.some(a=>a.angle===null)||new Set(around.map(a=>a.angle)).size!==4)return
	const opposite=around[(around.findIndex(t=>t.edge===arrival)+2)%4].edge
	const options=[]
	for(const next of at[v]){
		if(next!==opposite||!next.lineIds.includes(line))continue
		const arms=at[v].filter(e=>e!==arrival&&e!==next)
		const sides=arms.map(e=>U(g.nodes[other(e,v)])-U(g.nodes[v]))
		if(sides[0]*sides[1]>=0)continue
		for(const [row,t] of rows.entries()){
			if(arms.every(e=>e.lineIds.some(i=>t.lineIds.includes(i))))
				options.push({next,row,arms})
		}
	}
	if(options.length===1)return options[0]
}
function review({relations,res:{graph:g}},im){
	const {view:r}=forSigns(relations),masses=supports(g,r)
	const at=g.nodes.map(()=>[]),ports=new Map()
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	for(const m of g.masses)for(const v of m.nodes)ports.set(v,ports.has(v)?null:m)
	const {d,n}=r.frame,U=p=>d[0]*p.x+d[1]*p.y,V=p=>n[0]*p.x+n[1]*p.y
	const intact=m=>!m.runs.some(([y,x,z])=>im.v.subarray(y*im.width+x,y*im.width+z+1).includes(0))
	const trials=[]
	for(const s of r.stems){
		if(!s.freePoint||!s.heads.length||s.lineId==null)continue
		const st=r.staves.find(t=>t.id===s.staff)
		const heads=s.heads.map(i=>r.heads.find(h=>h.id===i))
		if(!st||heads.some(h=>!h||h.staff!==s.staff||!masses.get(h.id)))continue
		const origin=V({x:s.freePoint[0],y:s.freePoint[1]})
		const side=Math.sign(V(heads[0])-origin)
		if(!side||heads.some(h=>side*(V(h)-origin)<=0))continue
		const ordered=heads.slice().sort((a,b)=>side*(V(a)-V(b)))
		const last=ordered.at(-1),start=masses.get(last.id)
		if(!intact(start))continue
		for(const root of start.nodes)for(const first of at[root]){
			if(!first.lineIds.includes(s.lineId))continue
			const edges=[],crossings=[],seen=new Set([root])
			let e=first,v=root
			while(e){
				const j=other(e,v)
				if(seen.has(j)||side*(V(g.nodes[j])-V(g.nodes[v]))<=0)break
				seen.add(j)
				edges.push(e)
				v=j
				if(ports.has(v))break
				const pass=passage(g,at,v,e,s.lineId,st.rows,U)
				if(!pass||crossings.some(c=>c.row===pass.row))break
				crossings.push({node:v,row:pass.row,arms:pass.arms.map(a=>a.id)})
				e=pass.next
			}
			const m=ports.get(v)
			if(!crossings.length||!m||m===start||!intact(m)||m.nodes.some(i=>side*(V(g.nodes[i])-V(last))<=0))continue
			if(r.heads.some(h=>m.runs.some(([y,x,z])=>y===Math.round(h.y)&&x<=Math.round(h.x)&&Math.round(h.x)<=z)))continue
			if(r.symbols.some(t=>t.masses?.includes(m.id)))continue
			if(!continuous([...edges,...crossings.flatMap(c=>c.arms.map(i=>g.edges[i]))].map(sampled),g.nodes,im))continue
			trials.push({x:m.x,y:m.y,stem:s.id,head:last.id,staff:s.staff,mass:m.id,root,end:v,edges:edges.map(t=>t.id),crossings})
		}
	}
	trials.push(...require('./chord-through').through(g,r,at,im))
	const candidates=trials.filter(q=>!trials.some(t=>t!==q&&(t.stem===q.stem||t.mass===q.mass)))
	const leaves=require('./chord-leaf').leaves(g,r,at,im)
	candidates.push(...leaves.filter(q=>!trials.some(t=>t.stem===q.stem)&&
		!leaves.some(t=>t!==q&&(t.stem===q.stem||t.branch===q.branch))))
	return {candidates,conditional:true,reconstructed:false}
}
// Structural hypotheses only. Revalidate against the original ink, even
// when the caller provides a saved review from an earlier graph.
function project(input,result,im){
	if(JSON.stringify(review(input,im))!==JSON.stringify(result))throw Error('Stale chord continuation')
	if(!result.candidates.length)return input
	const {relations:r,res:{graph:g}}=input
	const heads=r.heads.slice(),stems=r.stems.slice(),headStem=r.links.headStem.slice()
	let next=Math.max(...heads.map(h=>h.id))+1
	for(const proof of result.candidates){
		const {staff,stem,mass,x,y}=proof,id=next++
		const size=[r.frame.d,r.frame.n].map(([a,b])=>{
			let lo=Infinity,hi=-Infinity
			if(proof.via==='leaf'){
				for(const [x,y] of g.edges[proof.branch].points){
					lo=Math.min(lo,a*x+b*y)
					hi=Math.max(hi,a*x+b*y)
				}
			}else for(const [y,x,z] of g.masses[mass].runs){
				lo=Math.min(lo,a*x+b*y,a*z+b*y)
				hi=Math.max(hi,a*x+b*y,a*z+b*y)
			}
			return (hi-lo)/r.frame.S
		})
		const i=stems.findIndex(s=>s.id===stem)
		stems[i]={...stems[i],heads:stems[i].heads.concat(id)}
		heads.push({id,x,y,staff,stems:[stem],size,pos:null,duration:null,hollow:null,
			alternatives:[{fill:'plin'},{fill:'gol'}],hypothesis:true,proof,source:'chord-row-continuation'})
		headStem.push({headId:id,stemId:stem,hypothesis:true,source:'chord-row-continuation'})
	}
	const extended={...input,relations:{...r,heads,stems,links:{...r.links,headStem}}}
	// The chord changed. Repeat the same ownership query for its new
	// members and leave all previously established associations intact.
	const lanes=require('./score-sign-lanes')
	const added=new Set(heads.slice(r.heads.length).map(h=>h.id))
	const claims=lanes.candidates(extended,im).filter(q=>added.has(q.head))
	return lanes.project(extended,{claims})
}
module.exports={review,passage,project}
