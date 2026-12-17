'use strict'
const {islands,inspect}=require('./ink-islands')
const {owner}=require('./score-sharp-grid')
const {forSigns}=require('./beam-head-staff')
const ends=e=>[e.a,e.b]
function shape(g,b,frame,holes){
	const coord=([a,c])=>p=>a*p.x+c*p.y
	const U=coord(frame.d),V=coord(frame.n)
	const es=b.edges.map(i=>g.edges[i]),at=new Map()
	for(const e of es)for(const v of ends(e)){
		if(!at.has(v))at.set(v,[])
		at.get(v).push(e)
	}
	if(at.size!==b.nodes.length||b.nodes.some(i=>!at.has(i)))return
	const vs=b.nodes.map(i=>g.nodes[i]),tips=vs.filter(t=>t.kind==='end').sort((a,c)=>V(a)-V(c))
	if(vs.some(t=>(at.get(t.id).length===1)!==(t.kind==='end')))return
	const core=vs.filter(t=>t.kind!=='end')
	if(!core.length)return
	const seen=new Set([core[0].id])
	for(const v of seen)for(const e of at.get(v))seen.add(e.a+e.b-v)
	if(seen.size!==vs.length)return
	const root=t=>{
		const [e]=at.get(t.id)
		return g.nodes[e.a+e.b-t.id]
	}
	const span=(a,f)=>{
		let lo=Infinity,hi=-Infinity
		for(const p of a){lo=Math.min(lo,f(p));hi=Math.max(hi,f(p))}
		return [lo,hi]
	}
	if(holes.length===1&&tips.length===1&&es.length===vs.length){
		const [tip]=tips,p=root(tip)
		const [left]=span(holes[0],U),[top]=span(holes[0],V)
		if(U(p)<left&&V(tip)<top&&V(tip)<V(p))return {kind:'bemol',via:'closed-return'}
	}
	if(holes.length===1&&tips.length===2&&es.length===vs.length){
		const [a,c]=tips,[p,q]=tips.map(root)
		const [left,right]=span(holes[0],U),[top,bottom]=span(holes[0],V)
		if(!(V(a)<V(p)&&V(p)<top&&bottom<V(q)&&V(q)<V(c)))return
		if(U(p)<left&&U(q)<left)return {kind:'bemol',via:'return'}
		if(U(a)<U(c)&&U(p)<U(q)&&U(p)<right&&U(q)>left)return {kind:'becar',via:'opposed'}
	}
	if(es.length-vs.length+1!==holes.length)return
	const [top,bottom]=span(core,V)
	if(!holes.length&&tips.length===3){
		const [a,c,d]=tips,p=root(a)
		if(!(V(a)<top&&V(p)<V(c)&&V(p)<V(d)&&at.get(p.id).length===3))return
		const back=[c,d].find(t=>root(t)!==p)
		if(!back||![c,d].some(t=>root(t)===p))return
		if(U(root(back))>Math.max(U(p),U(back)))return {kind:'bemol',via:'open-return'}
	}
	// Four strokes may touch along their interior, leaving all eight
	// terminals but no central paper cell.
	if(tips.length===8){
		const above=tips.slice(0,2),below=tips.slice(-2),middle=tips.slice(2,-2)
		if(!(V(above[1])<top&&bottom<V(below[0])&&V(above[1])<V(middle[0])&&V(middle.at(-1))<V(below[0])))return
		const [left,right]=span([...above,...below],U)
		if(middle.filter(t=>U(t)<left).length===2&&middle.filter(t=>U(t)>right).length===2)
			return {kind:'diez',via:holes.length?'crossings':'open-crossings'}
	}
}
// A compact region can connect the ends without an explicit graph edge.
// Preserve all its contacts and require the complete paper interior to
// lie between the two distinct attachment levels.
function compact(g,b,frame,holes){
	if(b.masses.length!==1||!holes.length)return
	const mass=g.masses[b.masses[0]],sites=new Set(mass.nodes)
	const tips=b.nodes.filter(i=>g.nodes[i].kind==='end')
	if(![2,8].includes(tips.length)||tips.some(i=>sites.has(i)))return
	const es=b.edges.map(i=>g.edges[i])
	const coord=([a,c])=>v=>a*v.x+c*v.y
	const U=coord(frame.d),V=coord(frame.n)
	tips.sort((a,c)=>V(g.nodes[a])-V(g.nodes[c]))
	const roots=[]
	for(const tip of tips){
		const incident=es.filter(e=>e.a===tip||e.b===tip)
		if(incident.length!==1)return
		const [e]=incident
		roots.push(e.a+e.b-tip)
	}
	const reached=new Set(sites)
	for(const v of reached)for(const e of es)if(e.a===v||e.b===v)reached.add(e.a+e.b-v)
	if(!b.nodes.every(v=>reached.has(v))||!mass.nodes.every(i=>b.nodes.includes(i)))return
	if(tips.length===8){
		// Two lateral pairs flank the other four ends. The central
		// paper must be enclosed between the two remaining pairs.
		const ordered=tips.map(i=>g.nodes[i]).sort((a,c)=>U(a)-U(c))
		if(!(U(ordered[1])<U(ordered[2])&&U(ordered[5])<U(ordered[6])))return
		const [a,b,c,d]=ordered.slice(2,6).sort((a,c)=>V(a)-V(c))
		if(!(V(b)<V(c)&&Math.max(U(a),U(b))>Math.min(U(c),U(d))&&
			Math.max(U(c),U(d))>Math.min(U(a),U(b))))return
		if(!holes.every(h=>h.every(t=>V(b)<V(t)&&V(t)<V(c)&&U(ordered[1])<U(t)&&U(t)<U(ordered[6]))))return
		return {kind:'diez',via:'compact-crossings',tips,roots}
	}
	const [a,c]=tips.map(i=>g.nodes[i]),[p,q]=roots.map(i=>g.nodes[i])
	if(!(U(a)<U(c)&&U(p)<U(q)&&V(a)<V(p)&&V(q)<V(c)))return
	if(!holes.every(h=>h.every(t=>V(p)<V(t)&&V(t)<V(q))))return
	if(!holes.some(h=>h.some(t=>U(p)<U(t)&&U(t)<U(q))))return
	return {kind:'becar',via:'compact',tips,roots}
}
const overlap=(s,b)=>s.edges?.some(i=>b.edges.includes(i))||s.masses?.some(i=>b.masses.includes(i))
const same=(a,b)=>a.length===b.length&&a.every(i=>b.includes(i))
function reusable(s,b){
	return s.kind==='semn-nedecis'&&same(s.edges||[],b.edges)&&same(s.masses||[],b.masses)
}
function groupsFor(r,m,evidence){
	const ids=m.column||[m.head]
	const stems=new Set(ids.map(i=>r.heads.find(h=>h.id===i)?.stems[0]))
	return [...stems].filter(i=>evidence.has(i)).map(i=>evidence.get(i))
}
function review(input,im){
	const {relations:r,res:{graph:g}}=input
	const {groups,labels}=islands(g,im)
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(y=>y.lineIds)))
	const {view,evidence}=forSigns(r)
	function intact(graph){
		const masses=require('./chord-ink-search').supports(g,graph)
		for(const [id,m] of masses)if(!m||m.runs.some(([y,x,z])=>im.v.subarray(y*im.width+x,y*im.width+z+1).includes(0)))masses.delete(id)
		return masses
	}
	const supports=intact(r),extended=evidence.size?intact(view):supports
	const open=[],extra=[],grouped=[]
	for(const b of groups){
		if(b.border||b.split||!b.edges.length||b.masses.length>1||b.edges.some(i=>g.edges[i].lineIds.some(j=>rows.has(j))))continue
		const used=r.symbols.filter(s=>overlap(s,b))
		if(used.length&&!(used.length===1&&reusable(used[0],b)))continue
		if(b.masses.some(i=>g.masses[i].runs.some(([y,x,z])=>im.v.subarray(y*im.width+x,y*im.width+z+1).includes(0))))continue
		if(!b.edges.every(i=>g.edges[i].points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)])))continue
		const vs=b.nodes.map(i=>g.nodes[i])
		if(!vs.some(t=>t.kind==='end')||!vs.some(t=>t.kind!=='end'))continue
		const body=inspect(b,labels,im)
		if(!body)continue
		const sign=b.masses.length?compact(g,b,r.frame,body.holes):shape(g,b,r.frame,body.holes)
		if(!sign)continue
		const core=body.holes.length?body.holes.flat():vs
		let matches=r.staves.map(st=>owner(r,st,body.ink,core)).filter(Boolean)
		if(!matches.length)matches=r.staves.map(st=>owner(r,st,body.ink,core,supports)).filter(Boolean)
		if(!matches.length)matches=r.staves.map(st=>owner(r,st,body.ink,core,supports,true)).filter(Boolean)
		if(!matches.length&&evidence.size){
			for(const column of [false,true]){
				matches=r.staves.map(st=>owner(view,st,body.ink,core,extended,column)).filter(Boolean)
				if(matches.length)break
			}
			for(const m of matches)m.groups=groupsFor(r,m,evidence)
		}
		if(matches.length!==1)continue
		if(used.length&&used[0].staff!==matches[0].staff)continue
		const q={...sign,...matches[0],edges:b.edges,masses:b.masses,seed:b.seed,size:b.size}
		if(used.length)q.reuse=used[0].id
		if(q.groups)grouped.push(q)
		else if(b.masses.length||used.length||q.column||q.headInk!==undefined)extra.push(q)
		else open.push(q)
	}
	const claims=open.filter(q=>!open.some(t=>t!==q&&t.head===q.head))
	claims.push(...extra.filter(q=>!open.some(t=>t.head===q.head)&&!extra.some(t=>t!==q&&t.head===q.head)))
	// Append group-dependent results last so they cannot renumber earlier symbols.
	claims.push(...grouped.filter(q=>![...open,...extra].some(t=>t.head===q.head)&&
		!grouped.some(t=>t!==q&&t.head===q.head)))
	return {claims,conditional:true,reconstructed:false}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	let id=Math.max(-1,...symbols.map(t=>t.id))+1
	for(const proof of trial.claims){
		const {head,stem,staff,kind,edges,masses}=proof
		let sourceGraph=r
		if(proof.groups){
			const {view,evidence}=forSigns(r)
			if(!proof.groups.length||JSON.stringify(groupsFor(r,proof,evidence))!==JSON.stringify(proof.groups))
				throw Error('Stale staff consensus')
			sourceGraph=view
		}
		if(!['diez','becar','bemol'].includes(kind)||!edges.length||
			(masses.length&&!(masses.length===1&&((proof.via==='compact'&&kind==='becar')||
				(proof.via==='compact-crossings'&&kind==='diez'))))||
			!r.heads.some(t=>t.id===head&&t.staff===staff&&t.stems.length===1&&t.stems[0]===stem)||
			!sourceGraph.stems.some(t=>t.id===stem&&t.staff===staff&&t.heads.includes(head))||
			accidentalHead.some(t=>t.head===head||t.symbol===proof.reuse)||
			symbols.some(t=>t.id!==proof.reuse&&overlap(t,proof)))
			throw Error('Stale island sign')
		const source='island-signs'
		const symbol=proof.reuse??id++
		if(proof.reuse!==undefined){
			const i=symbols.findIndex(t=>t.id===symbol&&t.staff===staff)
			if(i<0||!reusable(symbols[i],proof))throw Error('Stale undecided sign')
			symbols[i]={...symbols[i],kind,hypothesis:true,islandProof:proof}
		}else symbols.push({id:symbol,staff,kind,edges,masses,strokes:[],source,hypothesis:true,proof})
		accidentalHead.push({symbol,head,staff,source,contact:'island',hypothesis:true,proof})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={review,shape,project}
