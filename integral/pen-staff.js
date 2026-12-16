'use strict'
const {evidence,chain}=require('./beam-lanes')
const {primitives}=require('./pen-motifs')
const {enclosed}=require('./fill-ink')
const only=xs=>xs.length===1?xs[0]:undefined
const end=(e,v)=>e.a+e.b-v
const eq=(a,b)=>a.x===b[0]&&a.y===b[1]

// Continue the certified ledger path through the outside row. The next
// independent row must be the adjacent one on the same staff.
function enter(ctx,w,s,p){
	const {g,rows,r}=ctx,{byId,valid}=w
	const staff=r.staves.find(t=>t.id===p.entered)
	if(!staff||staff.rows.length<2||p.staff.labels.length!==1)return
	const first=p.staff.labels[0]
	const adjacent=staff.id+'/'+(first===staff.id+'/0'?1:staff.rows.length-2)
	const route=[...p.head.path].reverse().concat(p.staff.path),visited=new Set()
	let v=p.head.node
	if(!eq(g.nodes[v],s.headPoint))return
	for(const id of route){
		const e=byId.get(id)
		if(!e||visited.has(v)||e.a!==v&&e.b!==v||!valid([e]))return
		visited.add(v)
		v=end(e,v)
	}
	if(v!==p.staff.node||!visited.has(p.joint))return
	while(!visited.has(v)){
		visited.add(v)
		const incoming=route.at(-1)
		const pair=only(g.nodes[v].through.filter(a=>a.includes(incoming)))
		const e=pair&&byId.get(pair.find(i=>i!==incoming))
		if(!e||!e.lineIds.some(i=>s.lineIds.includes(i))||!valid([e]))return
		route.push(e.id)
		v=end(e,v)
		if(visited.has(v))return
		const labels=g.nodes[v].through.filter(a=>!a.includes(e.id)).flatMap(([a,b])=>
			byId.get(a).lineIds.filter(i=>rows.has(i)&&byId.get(b).lineIds.includes(i)).map(i=>rows.get(i)))
		if(!labels.length&&s.freePoint&&eq(g.nodes[v],s.freePoint)){
			const sides=w.incident[v].filter(a=>a!==e&&valid([a]))
			const arms=sides.filter(a=>w.owners.get(a.id).some(i=>rows.get(i)===adjacent))
			if(arms.length>=2&&arms.every(a=>end(a,v)!==v)&&
				new Set(arms.map(a=>end(a,v))).size>=2&&
				w.owners.get(e.id).some(i=>s.lineIds.includes(i))&&
				!sides.some(a=>w.owners.get(a.id).some(i=>rows.has(i)&&rows.get(i)!==adjacent))){
				return {staff:staff.id,first,adjacent,entry:p.staff.node,next:v,route,terminal:arms.map(a=>a.id)}
			}
			return
		}
		if(labels.length){
			if(labels.every(k=>k===adjacent))return {staff:staff.id,first,adjacent,entry:p.staff.node,next:v,route}
			return
		}
	}
}

// A mass may be the attachment of a loop, rather than its center.
// Keep the full/empty question open even with a closed paper component.
function loop(ctx,w,h,root,im){
	const {g,rows}=ctx
	const m=only(g.masses.filter(m=>m.nodes.includes(root)&&m.x===h.x&&m.y===h.y))
	if(!m)return
	const faces=(h.alternatives||[]).flatMap(a=>a.fill==='gol'?a.faces||[]:[])
	const f=only(g.faces.filter(f=>faces.includes(f.id)&&only(f.boundary.masses)===m.id))
	if(!f||!enclosed(f,im))return
	const es=f.boundary.edges.map(i=>w.byId.get(i))
	if(es.some(e=>e.lineIds.some(i=>rows.has(i)))||!w.valid(es))return
	const path=chain(es)
	if(!path||path.includes(root)||!m.nodes.includes(path[0])||!m.nodes.includes(path.at(-1)))return
	if(path.slice(1,-1).some(i=>g.nodes[i].masses.length))return
	// Geometry for the ownership renderer, after the topological decision.
	const points=es.flatMap(e=>e.points).concat(m.runs.flatMap(([y,a,b])=>[[a,y],[b,y]]))
	const size=[ctx.r.frame.d,ctx.r.frame.n].map(([u,v])=>{
		const xs=points.map(([x,y])=>x*u+y*v)
		return (Math.max(...xs)-Math.min(...xs))/ctx.r.frame.S
	})
	return {id:f.id,x:f.x,y:f.y,mass:m.id,edges:f.boundary.edges,size}
}
function candidates(ctx,im){
	const {r}=ctx,w=evidence(ctx,im),out=[]
	if(!r.signals.some(t=>t.kind==='conflict-linie-suplimentară'&&t.staffConflict))return out
	w.owners=primitives(ctx.res).edges
	for(const t of r.signals){
		if(t.kind!=='conflict-linie-suplimentară'||!t.staffConflict)continue
		const s=r.stems.find(s=>s.id===only(t.stems)),h=r.heads.find(h=>h.id===only(t.heads))
		if(!s||!h||only(s.heads)!==h.id||only(h.stems)!==s.id||!s.headPoint)continue
		const paths=t.proof.map(p=>enter(ctx,w,s,p))
		const first=paths[0]
		if(!first||!paths.every(q=>q&&q.staff===first.staff&&q.route.join()===first.route.join()))continue
		const anchor=loop(ctx,w,h,t.proof[0].head.node,im)
		out.push({stem:s.id,head:h.id,...first,...(anchor?{anchor}:{})})
	}
	return out
}
module.exports={candidates}

// Materialise one conditional reading. The ledger conflict remains live
// so the score solver cannot infer synchrony from this reassignment.
function project(r,p){
	const h=r.heads.find(h=>h.id===p.head),s=r.stems.find(s=>s.id===p.stem)
	const link=only(r.links.headStem.filter(a=>a.headId===h.id&&a.stemId===s.id))
	if(!link)throw Error('Missing unique head-stem link')
	const prior=structuredClone({head:h,stem:s,link})
	if(p.anchor){
		h.x=p.anchor.x
		h.y=p.anchor.y
		h.size=p.anchor.size
		for(const k of ['area','axis'])delete h[k]
	}
	h.staff=p.staff
	h.hypothesis=true
	h.duration=null
	for(const k of ['u','v','pos'])delete h[k]
	for(const k of ['v','pos'])delete link[k]
	link.hypothesis=true
	if(s.staff!==p.staff){
		s.staff=p.staff
		s.hypothesis=true
		for(const k of ['u','vTop','vBottom','length'])delete s[k]
	}
	r.signals.push({kind:'lectură-portativ',heads:[h.id],stems:[s.id],proof:p,prior,hypothesis:true,
		note:'Traseu spre două rânduri consecutive. Lectura pe portative diferite rămâne posibilă. Poziția și durata sunt deschise.'})
}
module.exports.project=project
