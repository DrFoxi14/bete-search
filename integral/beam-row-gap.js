'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const distinct=a=>[...new Set(a)]
const one=a=>a.length===1?a[0]:undefined
function rowGaps(ctx,im){
	const {g,r,rows,edges}=ctx,{byId,incident,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const P=([x,y])=>({x,y})
	const taken=new Set(r.symbols.flatMap(t=>t.masses||[]))
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const t of r.signals)for(const a of t.items||[])if(a.kind==='masă')taken.add(a.id)
	const options=[]
	for(const s of r.stems){
		if(!s.beams.length||s.heads.length||!s.headPoint||!s.freePoint||r.links.headStem.some(t=>t.stemId===s.id))continue
		const a=P(s.headPoint),b=P(s.freePoint),side=Math.sign(V(a)-V(b))
		const end=one(distinct(s.lineIds.flatMap(i=>edges.get(i)).flatMap(ends)).filter(v=>g.nodes[v].x===a.x&&g.nodes[v].y===a.y))
		if(end===undefined||g.nodes[end].masses.length)continue
		const leg=one(incident[end])
		if(!leg||claimed.has(leg.id)||!valid([leg]))continue
		const hs=r.heads.filter(h=>h.staff===s.staff).sort((a,b)=>U(a)-U(b))
		const i=hs.findIndex(h=>U(h)>U(a)),left=hs[i-1],right=hs[i]
		if(!left||!right||U(left)>=U(a))continue
		const inside=p=>U(left)<U(p)&&U(p)<U(right)
		for(const m of g.masses){
			if(!inside(m)||side*(V(m)-V(a))<=0||taken.has(m.id)||m.through.length!==1)continue
			let arms=m.through[0].map(id=>byId.get(id))
			const outer=distinct(m.nodes.flatMap(v=>incident[v])).filter(e=>ends(e).some(v=>!m.nodes.includes(v)))
			if(arms.length!==2||arms[0]===arms[1]||arms.some(e=>!e||claimed.has(e.id)||!valid([e])))continue
			const internal=arms.every(e=>e&&ends(e).every(v=>m.nodes.includes(v)))
			if(internal)arms=outer
			if(arms.length!==2||!arms.every(e=>e&&ends(e).some(v=>m.nodes.includes(v))))continue
			const row=one(distinct(arms.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean))))
			if(!row?.startsWith(s.staff+'/')||!arms.every(e=>e.lineIds.some(i=>rows.get(i)===row)))continue
			const points=m.runs.flatMap(([y,l,h])=>Array.from({length:h-l+1},(_,i)=>[l+i,y]))
			if(!continuous([{a:0,b:0,points}],[{pixels:[]}],im))continue
			if(arms.some(e=>claimed.has(e.id)||!valid([e])))continue
			const ports=arms.map(e=>one(ends(e).filter(v=>m.nodes.includes(v))))
			if(ports.includes(undefined))continue
			const joined=continuous([{a:ports[0],b:ports[1],points}],g.nodes,im)
			options.push({stem:s.id,mass:m.id,x:m.x,y:m.y,row,through:m.through[0].slice().sort((a,b)=>a-b),internal,joined,end,leg:leg.id,arms:arms.map(e=>e.id).sort((a,b)=>a-b),
				bounds:[left.id,right.id],source:'detached'})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.mass===c.mass||t.stem===c.stem))).sort((a,b)=>a.stem-b.stem)
}
module.exports={rowGaps}
