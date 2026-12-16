'use strict'
const {primitives}=require('./pen-motifs')
const {chain}=require('./beam-lanes')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),rows=new Map(),out=[]
	for(const t of r.staves)for(const [i,row] of t.rows.entries())for(const k of row.lineIds)rows.set(k,t.id+'/'+i)
	const reserved=new Set([...r.beams,...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const row=e=>edges.get(e.id).some(k=>rows.has(k))
	const loc=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const rings=[]
	for(const f of g.faces){
		const m=g.masses[only(f.boundary.masses)]
		if(!m||!f.runs.length||r.symbols.some(t=>t.masses?.includes(m.id)))continue
		const rim=f.boundary.edges.map(i=>g.edges[i]).filter(e=>e.a!==e.b&&!row(e))
		if(!rim.length||rim.some(e=>taken.has(e.id)))continue
		const path=chain(rim)
		if(!path||!m.nodes.includes(path[0])||!m.nodes.includes(path.at(-1))||path.slice(1,-1).some(v=>g.nodes[v].masses.length))continue
		const nodes=g.nodes.slice()
		for(const j of m.nodes)nodes[j]={...g.nodes[j],pixels:[...g.nodes[j].pixels,...pixels(m)]}
		const internal=distinct(m.nodes.flatMap(v=>at.get(v)||[])).filter(e=>e.a!==e.b&&m.nodes.includes(e.a)&&m.nodes.includes(e.b))
		rim.push(...internal)
		if(!supported(rim,nodes,im))continue
		const paper=separates(rim,{nodes},im)
		if(!paper||f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean)))continue
		rings.push({m,f,rim,path,nodes,paper})
	}
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||u.staves.length!==1||u.assignedStem!=null||used.has(u.id)||!u.edges.length||
			['heads','beams','barlines','stems'].some(k=>u.touches[k].length))continue
		const shaft=u.edges.map(i=>g.edges[i]),staff=u.staves[0]
		const path=chain(shaft)
		if(!path||shaft.some(e=>taken.has(e.id)))continue
		const line=only(edges.get(shaft[0].id).filter(k=>!reserved.has(k)&&!rows.has(k)&&shaft.every(e=>edges.get(e.id).includes(k))))
		if(line===undefined)continue
		if(g.nodes[path.at(-1)].degree===1)path.reverse()
		const tip=path[0],root=path.at(-1)
		if(g.nodes[tip].degree!==1)continue
		const levels=[],support=[]
		for(const v of path.slice(1,-1)){
			const sides=at.get(v).filter(e=>!shaft.includes(e))
			if(!sides.length)continue
			const key=only(distinct(sides.flatMap(e=>edges.get(e.id).map(k=>rows.get(k))).filter(Boolean)))
			if(!key?.startsWith(staff+'/')||sides.length!==2||!g.nodes[v].through.some(pair=>sides.every(e=>pair.includes(e.id)))){levels.length=0;break}
			levels.push(Number(key.split('/')[1]))
			support.push(...sides)
		}
		if(levels.length<2||Math.abs(levels[1]-levels[0])!==1||levels.some((x,i)=>x!==levels[0]+i*(levels[1]-levels[0])))continue
		for(const {m,f,rim,path:loop,nodes,paper} of rings){
			if(shaft.some(e=>rim.includes(e)))continue
			const touches=p=>m.nodes.includes(p)||loop.includes(p)
			const proof=[...shaft,...support,...rim]
			let prior
			if(m.nodes.includes(root)){
				const old=only(r.stems.filter(s=>s.staff===staff&&s.heads.length===1&&!s.beams.length&&
					[loc(s.headPoint),loc(s.freePoint)].every(n=>n&&touches(n.id))&&rim.some(e=>edges.get(e.id).some(k=>s.lineIds.includes(k)))))
				if(!old)continue
				const h=r.heads.find(h=>h.id===old.heads[0])
				if(!h?.hollow||only(h.stems)!==old.id||old.beamCount||old.alternatives.length)continue
				prior=old.id
			}else{
				const sides=at.get(root).filter(e=>!shaft.includes(e))
				const link=only(sides.filter(e=>loop.includes(e.a+e.b-root)))
				if(!link||sides.length!==2||!g.nodes[root].through.some(pair=>sides.every(e=>pair.includes(e.id))))continue
				const leaf=sides.find(e=>e!==link)
				if(nodes[leaf.a+leaf.b-root].degree!==1||!nodes[link.a+link.b-root].through.some(pair=>pair.includes(link.id)&&rim.some(e=>pair.includes(e.id))))continue
				if([...sides,...rim].some(e=>edges.get(e.id).some(k=>reserved.has(k))))continue
				if(r.heads.some(h=>h.faces?.includes(f.id))||r.stems.some(s=>[loc(s.headPoint),loc(s.freePoint)].some(n=>n&&touches(n.id))))continue
				proof.push(...sides)
			}
			if(!supported(proof,nodes,im))continue
			out.push({staff,stroke:u.id,root,tip,line,face:f.id,mass:m.id,paper,edges:proof.map(e=>e.id),...(prior===undefined?{}:{prior})})
		}
	}
	// The old shaft starts inside one end of the closed contour. A
	// staff line crosses the contour and divides its paper into two faces.
	for(const s of r.stems){
		if(s.heads.length!==1||s.beams.length||s.beamCount||s.alternatives.length)continue
		const h=r.heads.find(h=>h.id===s.heads[0]),start=loc(s.headPoint),tip=loc(s.freePoint)
		if(!h||h.hollow||only(h.stems)!==s.id||!start||!tip||start.degree!==1||tip.degree!==1)continue
		const m=g.masses[only(start.masses)]
		if(!m||r.symbols.some(t=>t.masses?.includes(m.id)))continue
		const arm=only(at.get(start.id)),owns=e=>edges.get(e.id).some(k=>s.lineIds.includes(k))
		if(!arm||!owns(arm)||row(arm))continue
		const v=arm.a+arm.b-start.id
		const chord=only(at.get(v).filter(e=>row(e)&&m.nodes.includes(e.a+e.b-v)))
		if(!chord||!g.nodes[v].through.some(pair=>pair.includes(chord.id)&&pair.every(i=>row(g.edges[i]))))continue
		const neck=only(at.get(v).filter(e=>!row(e)&&e!==arm&&owns(e)))
		if(!neck)continue
		const root=neck.a+neck.b-v
		const back=only(at.get(root).filter(e=>!row(e)&&m.nodes.includes(e.a+e.b-root)))
		if(!back)continue
		const branch=[arm,chord,neck,back]
		const faces=[arm,neck].map(e=>only(g.faces.filter(f=>f.boundary.edges.includes(chord.id)&&f.boundary.edges.includes(e.id)&&
			(e===arm?!f.boundary.edges.includes(neck.id):f.boundary.edges.includes(back.id)))))
		if(faces.some(f=>!f?.runs.length))continue
		const nodes=g.nodes.slice()
		for(const j of m.nodes)nodes[j]={...g.nodes[j],pixels:[...g.nodes[j].pixels,...pixels(m)]}
		const paper=[[arm,chord],[chord,neck,back]].map(es=>separates(es,{nodes},im))
		if(paper.some(q=>!q)||paper[0].join()===paper[1].join())continue
		const shaft=[],seen=new Set([v]),support=[]
		let j=root,prev=neck
		while(!seen.has(j)&&j!==tip.id){
			seen.add(j)
			const pair=only(nodes[j].through.filter(p=>p.includes(prev.id)))
			const e=only(at.get(j).filter(e=>e!==prev&&owns(e)&&pair?.includes(e.id)))
			if(!e)break
			const sides=at.get(j).filter(q=>q!==prev&&q!==e&&row(q))
			if(sides.length===2)support.push(...sides)
			shaft.push(e)
			prev=e
			j=e.a+e.b-j
		}
		if(j!==tip.id||!support.length)continue
		const line=only(s.lineIds.filter(k=>shaft.every(e=>edges.get(e.id).includes(k))))
		const proof=[...branch,...shaft,...support]
		if(line===undefined||proof.some(e=>taken.has(e.id))||!supported(proof,nodes,im))continue
		out.push({staff:s.staff,root,tip:tip.id,line,face:faces[0].id,second:faces[1].id,mass:m.id,paper,
			edges:proof.map(e=>e.id),prior:s.id})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stroke!==undefined&&q.stroke===p.stroke||p.face===q.face||p.mass===q.mass)))
}
function apply({res,relations:r},p){
	const g=res.graph,fs=[p.face,p.second].filter(i=>i!==undefined).map(i=>g.faces[i])
	const a=g.nodes[p.root],b=g.nodes[p.tip],staff=p.staff
	const old=r.stems.find(s=>s.id===p.prior),h=old&&r.heads.find(h=>h.id===old.heads[0])
	const stem=old?.id??1+Math.max(-1,...r.stems.map(s=>s.id))
	const head=h?.id??1+Math.max(-1,...r.heads.map(h=>h.id))
	const stroke=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.stroke)
	const link=r.links.headStem.find(t=>t.stemId===stem&&t.headId===head)
	const prior=structuredClone({...(old?{stem:old,head:h,link}:{}),...(stroke?{stroke}:{})})
	const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
	const runs=fs.flatMap(f=>f.runs),size=[extent(runs.flatMap(([,a,b])=>[a,b])),extent(runs.map(([y])=>y))]
	const coords=['x','y'].map(k=>fs.reduce((n,f)=>n+f[k],0)/fs.length)
	const note={id:head,x:coords[0],y:coords[1],size,staff,stems:[stem],faces:fs.map(f=>f.id),hollow:true,
		alternatives:h&&!h.hollow?[...h.alternatives,{fill:'plin',source:'prior'}]:h?.alternatives||[],duration:null,hypothesis:true}
	const shaft={id:stem,staff,heads:[head],lineId:p.line,lineIds:[p.line],beams:[],beamCount:0,alternatives:[],hypothesis:true,
		headPoint:[a.x,a.y],freePoint:[b.x,b.y],x1:a.x,y1:a.y,x2:b.x,y2:b.y}
	const relation={headId:head,stemId:stem,contact:p.second!==undefined?'joint':p.prior!==undefined?'mass':'branch',hypothesis:true}
	if(stroke)stroke.assignedStem=stem
	if(old){
		if(!link)throw Error("Missing head attachment")
		r.heads[r.heads.indexOf(h)]=note
		r.stems[r.stems.indexOf(old)]=shaft
		r.links.headStem[r.links.headStem.indexOf(link)]=relation
	}else{
		r.heads.push(note)
		r.stems.push(shaft)
		r.links.headStem.push(relation)
	}
	r.signals.push({kind:'contur-prin-masă',source:'pen-mass-ring',proof:p,heads:[head],stems:[stem],prior,hypothesis:true})
}
module.exports={candidates,apply}
