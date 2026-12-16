'use strict'
const {primitives}=require('./pen-motifs')
const {chain}=require('./beam-lanes')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const vertices=es=>distinct(es.flatMap(e=>[e.a,e.b]))
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),rows=new Map(),rings=[],out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	for(const t of r.staves)for(const [i,row] of t.rows.entries())for(const k of row.lineIds)rows.set(k,t.id+'/'+i)
	const reserved=new Set([...r.beams,...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	for(const u of r.unexplained)if(u.kind==='trăsătură'&&(used.has(u.id)||u.assignedStem!=null))for(const i of u.edges)taken.add(i)
	const free=e=>!taken.has(e.id)&&!edges.get(e.id).some(k=>reserved.has(k)||rows.has(k))
	const paired=(v,es)=>es.length===2&&g.nodes[v].through.some(pair=>es.every(e=>pair.includes(e.id)))
	function crossing(v,es){
		if(!paired(v,es))return
		const key=only(distinct(es.flatMap(e=>edges.get(e.id).map(k=>rows.get(k))).filter(Boolean)))
		if(key&&es.every(e=>edges.get(e.id).some(k=>rows.get(k)===key)))return key
	}
	for(const f of g.faces){
		if(!f.runs.length||f.boundary.masses.length||r.heads.some(h=>h.faces?.includes(f.id)))continue
		const rim=f.boundary.edges.map(i=>g.edges[i]),vs=vertices(rim)
		if(!rim.length||rim.some(e=>!free(e))||vs.some(v=>g.nodes[v].masses.length))continue
		const arms=[],levels=[]
		let conflict=false
		for(const v of vs){
			const inside=at.get(v).filter(e=>rim.includes(e))
			if(inside.length!==2){conflict=true;break}
			const rest=at.get(v).filter(e=>!rim.includes(e)&&e.a!==e.b)
			if(!rest.length)continue
			const key=crossing(v,rest)
			if(!key){conflict=true;break}
			levels.push(key)
			arms.push(...rest)
		}
		if(conflict||levels.length!==2||!supported([...rim,...arms],g.nodes,im))continue
		const [[staff,i],[other,j]]=levels.map(k=>k.split('/').map(Number))
		if(staff!==other||Math.abs(i-j)!==1)continue
		const paper=separates(rim,g,im)
		if(!paper||f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean)))continue
		rings.push({f,staff,levels:[i,j],paper,proof:[...rim,...arms]})
	}
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||u.staves.length!==1||u.stemContacts?.length||u.assignedStem!=null||
			['heads','beams','barlines','masses','stems'].some(k=>u.touches[k].length))continue
		const shaft=u.edges.map(i=>g.edges[i])
		if(!shaft.length||!shaft.every(free))continue
		const line=only(edges.get(shaft[0].id).filter(k=>shaft.every(e=>edges.get(e.id).includes(k))))
		if(line===undefined)continue
		const path=chain(shaft)
		if(!path||path.some(i=>g.nodes[i].masses.length))continue
		if(g.nodes[path.at(-1)].degree===1)path.reverse()
		const tip=path[0],root=path.at(-1),staff=u.staves[0]
		if(g.nodes[tip].degree!==1)continue
		const fork=at.get(root).filter(e=>!shaft.includes(e))
		if(fork.length!==2||fork.some(e=>!free(e)||!edges.get(e.id).includes(line)||g.nodes[e.a+e.b-root].degree!==1))continue
		const levels=[],proof=[...shaft,...fork]
		for(const v of path.slice(1,-1)){
			const sides=at.get(v).filter(e=>!shaft.includes(e))
			if(!sides.length)continue
			const key=crossing(v,sides)
			if(!key?.startsWith(staff+'/')||!paired(v,at.get(v).filter(e=>shaft.includes(e)))){levels.length=0;break}
			levels.push(Number(key.split('/')[1]))
			proof.push(...sides)
		}
		if(levels.length<2||!supported(proof,g.nodes,im))continue
		const step=levels[1]-levels[0]
		if(Math.abs(step)!==1||levels.some((x,i)=>x!==levels[0]+step*i))continue
		for(const ring of rings){
			if(ring.staff!==staff||!ring.levels.every(x=>[1,2].includes((x-levels.at(-1))*step)))continue
			const zone=[U(ring.f),...path.map(i=>U(g.nodes[i]))]
			const between=x=>Math.min(...zone)<=x&&x<=Math.max(...zone)
			if(r.heads.some(h=>h.staff===staff&&between(U(h)))||r.barlines.some(b=>b.staves.includes(staff)&&between(b.U)))continue
			out.push({staff,stroke:u.id,root,tip,line,face:ring.f.id,paper:ring.paper,levels:ring.levels,
				edges:[...proof,...ring.proof].map(e=>e.id)})
		}
	}
	const unique=out.filter(p=>!out.some(q=>q!==p&&(q.stroke===p.stroke||p.face===q.face)))
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	for(const p of unique){
		const st=r.staves.find(t=>t.id===p.staff),f=g.faces[p.face]
		const bars=r.barlines.filter(t=>t.staves.includes(p.staff)).map(t=>t.U)
		const band=x=>st.rows.filter(row=>V(x)>row.a+row.b*U(x)).length
		const from=U(f),inside=x=>x>from
		const stop=Math.min(...bars.filter(inside),...r.heads.filter(h=>h.staff===p.staff).map(U).filter(inside),
			...unique.filter(q=>q!==p&&q.staff===p.staff).map(q=>U(g.faces[q.face])).filter(inside))
		const dots=r.signals.filter(t=>t.source==='pen-unassigned-dot'&&t.staff===p.staff&&!t.heads.length&&!t.stems.length)
		const dot=only(dots.flatMap(t=>{
			const item=only(t.items)
			if(item?.kind!=='masă')return []
			const m=g.masses[item.id]
			if(!m||m.nodes.length||!pixels(m).length||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))return []
			if(!inside(U(m))||U(m)>=stop||band(m)!==band(f)||band(m)!==Math.max(...p.levels))return []
			return [item.id]
		}))
		if(dot!==undefined)p.dot=dot
	}
	return unique
}
function apply({res,relations:r},p){
	const g=res.graph,f=g.faces[p.face],a=g.nodes[p.root],b=g.nodes[p.tip]
	const u=r.unexplained.find(q=>q.kind==='trăsătură'&&q.id===p.stroke)
	const head=1+Math.max(-1,...r.heads.map(q=>q.id)),stem=1+Math.max(-1,...r.stems.map(q=>q.id))
	const extent=xs=>(Math.max(...xs)-Math.min(...xs)+1)/r.frame.S
	const size=[extent(f.runs.flatMap(([,a,b])=>[a,b])),extent(f.runs.map(([y])=>y))]
	const prior={stroke:structuredClone(u)}
	u.assignedStem=stem
	r.heads.push({id:head,x:f.x,y:f.y,faces:[f.id],staff:p.staff,size,hollow:true,stems:[stem],
		hypothesis:true,alternatives:[],duration:null})
	r.stems.push({id:stem,lineId:p.line,lineIds:[p.line],staff:p.staff,heads:[head],beams:[],beamCount:0,
		headPoint:null,detachedEnd:[a.x,a.y],freePoint:[b.x,b.y],x1:a.x,y1:a.y,x2:b.x,y2:b.y,hypothesis:true,alternatives:[]})
	r.links.headStem.push({stemId:stem,headId:head,hypothesis:true,contact:'detached'})
	if(p.dot!==undefined){
		const t=only(r.signals.filter(t=>t.source==='pen-unassigned-dot'&&only(t.items)?.id===p.dot))
		prior.dot=structuredClone(t)
		Object.assign(t,{source:'pen-space-dot',heads:[head],stems:[stem],dots:1,readings:['fără punct','1 punct']})
	}
	r.signals.push({kind:'contur-detașat',source:'pen-space-ring',heads:[head],stems:[stem],prior,proof:p,hypothesis:true})
}
module.exports={candidates,apply}
