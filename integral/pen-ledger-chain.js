'use strict'
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură')
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const signal of r.signals){
		const p=signal.proof
		if(signal.kind!=='acord-ambiguu'||!p?.heads?.length||!p.heads.every(h=>h.cross?.length===2)||p.shaft?.length!==p.heads.length)continue
		const shaft=r.stems.find(s=>s.id===p.stem),staff=r.staves.find(s=>s.id===p.staff)
		if(!staff||shaft?.staff!==staff.id||shaft.heads.length!==p.heads.length+1)continue
		const heads=shaft.heads.map(i=>r.heads.find(h=>h.id===i))
		if(heads.some(h=>h?.staff!==staff.id||only(h.stems)!==shaft.id))continue
		const chain=p.heads.map(a=>only(heads.filter(h=>h.x===a.x&&h.y===a.y)))
		const anchor=only(heads.filter(h=>!chain.includes(h)))
		if(!anchor||!chain.every(Boolean))continue
		const side=Math.sign(V(chain.at(-1))-V(anchor))
		const row=side>0?staff.rows.at(-1):staff.rows[0]
		const depth=h=>side*(V(h)-row.a-row.b*U(h))
		const evidence=[...p.shaft,...p.heads.flatMap(a=>[...a.cross,a.arm,a.terminal,...a.tips])]
		if(evidence.some(i=>reserved.has(i))||!supported(evidence.map(i=>g.edges[i]),g.nodes,im))continue
		const lines=p.heads.map((a,i)=>{
			const root=g.nodes[a.root],link=g.edges[p.shaft[i]]
			if(![link.a,link.b].includes(root.id)||i&&link.a+link.b-root.id!==p.heads[i-1].root)return
			if(depth(root)<=Math.max(0,depth(i?chain[i-1]:anchor))||depth(root)>=depth(chain[i]))return
			const t=only(strokes.filter(t=>t.edges?.some(id=>a.cross.includes(id))))
			if(!t||t.class||t.assignedStem!=null||t.edges.length!==2||!a.cross.every(id=>t.edges.includes(id)))return
			if(!root.through.some(pair=>a.cross.every(id=>pair.includes(id))))return
			const tips=a.cross.map(id=>g.nodes[g.edges[id].a+g.edges[id].b-root.id])
			if(!tips.every(v=>v.degree===1&&depth(v)>0))return
			const us=tips.map(U),owners=chain.slice(i)
			if(![root,...owners].every(h=>Math.min(...us)<U(h)&&U(h)<Math.max(...us)))return
			return {id:t.id,joint:root.id,edges:a.cross,heads:owners.map(h=>h.id)}
		})
		if(lines.every(Boolean))out.push({staff:p.staff,stem:p.stem,side,evidence,lines})
	}
	return out.filter(q=>!out.some(t=>q!==t&&t.evidence.some(i=>q.evidence.includes(i))))
}
module.exports={candidates}
