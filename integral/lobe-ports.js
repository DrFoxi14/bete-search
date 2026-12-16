'use strict'
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const sorted=a=>[...a].sort((a,b)=>a-b)
const same=(a,b)=>a.length===b.length&&sorted(a).every((v,i)=>v===sorted(b)[i])
function ports(ctx,im){
	const {g,r,rows}=ctx,{byId,incident,ink,valid}=evidence(ctx,im),out=[]
	const [nx,ny]=r.frame.n
	const V=p=>nx*p.x+ny*p.y
	const contains=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)
	for(const s of r.stems){
		if(s.heads.length!==2)continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id))
		if(hs.length!==2||hs.some(h=>!h.split||h.staff!==s.staff||h.stems.length!==2))continue
		const ss=r.stems.filter(t=>hs[0].stems.includes(t.id))
		if(ss.length!==2||s.id!==Math.min(...ss.map(t=>t.id))||ss.some(t=>t.staff!==s.staff||!same(t.heads,s.heads)||!t.headPoint||!t.freePoint))continue
		if(!same(ss.map(t=>t.id),hs[1].stems))continue
		const links=r.links.headStem.filter(t=>s.heads.includes(t.headId)||hs[0].stems.includes(t.stemId))
		if(links.length!==4||ss.some(t=>!same(links.filter(l=>l.stemId===t.id).map(l=>l.headId),s.heads)))continue
		const ms=g.masses.filter(m=>hs.every(h=>contains(m,h)))
		if(ms.length!==1)continue
		const [m]=ms
		if(m.lobes.length!==2||m.saddles.length!==1||!same([m.saddles[0].a,m.saddles[0].b],[0,1]))continue
		const side=p=>Math.sign(V(p)-V(m.saddles[0]))
		const internal=g.edges.filter(e=>ends(e).every(v=>m.nodes.includes(v)))
		const contacts=[]
		for(const d of [-1,1]){
			const here=p=>side(p)===d
			const heads=hs.filter(here),lobes=m.lobes.filter(here)
			if(heads.length!==1||lobes.length!==1||!contains(m,lobes[0]))continue
			const nodes=m.nodes.filter(v=>here(g.nodes[v]))
			const crossings=[]
			for(const pair of m.through){
				const es=pair.map(i=>byId.get(i))
				if(es.length!==2||!es.every(e=>ends(e).some(v=>nodes.includes(v))&&valid([e])))continue
				for(const i of es[0].lineIds)if(rows.get(i)?.startsWith(s.staff+'/')&&es[1].lineIds.includes(i)){
					crossings.push({row:rows.get(i),edges:sorted(pair)})
				}
			}
			if(crossings.length!==1)continue
			const joints=[]
			for(const t of ss)for(const v of nodes){
				const p=g.nodes[v]
				if(p.x!==t.headPoint[0]||p.y!==t.headPoint[1])continue
				const [x,y]=t.freePoint
				if(d*(V({x,y})-V(p))<=0)continue
				for(const e of incident[v])if(!internal.includes(e)&&t.lineIds.some(i=>ink(i).includes(e)))joints.push({stem:t.id,v,edge:e.id})
			}
			if(joints.length!==1)continue
			const [joint]=joints
			// Check the local path without borrowing ink from the other lobe.
			const pixels=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>({x:a+i,y}))).filter(here)
			const patch=pixels.map(({x,y})=>({a:joint.v,b:joint.v,points:[[x,y]]}))
			const inside=internal.filter(e=>ends(e).every(v=>nodes.includes(v))&&e.points.every(([x,y])=>here({x,y})))
			if(!valid([...patch,...inside,byId.get(joint.edge)]))continue
			contacts.push({...joint,head:heads[0].id,crossing:crossings[0]})
		}
		if(contacts.length!==2||contacts[0].stem===contacts[1].stem||contacts[0].crossing.row===contacts[1].crossing.row)continue
		out.push({mass:m.id,contacts})
	}
	return out.sort((a,b)=>a.mass-b.mass)
}
module.exports={ports}
