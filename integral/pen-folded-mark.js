'use strict'
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({relations:r,res},im){
	const g=res.graph,out=[]
	let pr
	for(const s of r.stems){
		if(!s.headPoint||!s.freePoint||s.beams.length||s.heads.length!==1)continue
		const h=r.heads.find(h=>h.id===s.heads[0]),st=r.staves.find(t=>t.id===s.staff)
		if(!h||only(h.stems)!==s.id||h.staff!==s.staff||!st)continue
		if(r.unexplained.some(t=>t.ledgerHeads?.includes(h.id))||r.links.accidentalHead.some(t=>t.head===h.id||t.headId===h.id))continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
		if(signals.some(t=>t.stems?.some(i=>i!==s.id)||t.heads?.some(i=>i!==h.id)))continue
		const at=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
		const a=at(s.freePoint),b=at(s.headPoint)
		if(a?.degree!==1||b?.degree!==2||a.masses.length||b.masses.length)continue
		pr??=require('./pen-motifs').primitives(res)
		const on=(i,row)=>pr.edges.get(i).some(k=>row.lineIds.includes(k))
		const first=only(pr.at.get(a.id))
		if(!first)continue
		const u=other(first,a.id)
		const middle=only(pr.at.get(b.id).filter(e=>other(e,b.id)===u))
		if(!middle||!g.nodes[u].through.some(pair=>pair.includes(first.id)&&pair.includes(middle.id)))continue
		const last=only(pr.at.get(b.id).filter(e=>e.id!==middle.id))
		if(!last)continue
		const v=other(last,b.id)
		const row=(j,exclude)=>only(st.rows.flatMap((t,index)=>g.nodes[j].through
			.filter(pair=>pair.every(i=>!exclude.includes(i)&&on(i,t))).map(pair=>({index,pair}))))
		const near=row(u,[first.id,middle.id]),far=row(v,[last.id])
		if(!near||!far||Math.abs(near.index-far.index)!==1)continue
		const tail=only(g.nodes[v].through.filter(pair=>pair.includes(last.id)&&pair.every(i=>!far.pair.includes(i))))
		if(!tail)continue
		const end=g.edges[tail.find(i=>i!==last.id)]
		if(!end||g.nodes[other(end,v)].degree!==1)continue
		const branches=[]
		for(const j of far.pair){
			const w=other(g.edges[j],v)
			const through=only(g.nodes[w].through.filter(pair=>pair.includes(j)&&pair.every(i=>on(i,st.rows[far.index]))))
			if(!through)continue
			const arm=only(pr.at.get(w).filter(e=>!g.nodes[w].through.some(pair=>pair.includes(e.id))&&g.nodes[other(e,w)].degree===1&&!on(e.id,st.rows[far.index])))
			if(arm)branches.push({arm:arm.id,row:j})
		}
		const branch=only(branches)
		if(!branch)continue
		const evidence=[first.id,middle.id,last.id,end.id,...near.pair,...far.pair,branch.arm]
		if(new Set(evidence).size!==evidence.length||!evidence.every(i=>supported([g.edges[i]],g.nodes,im)))continue
		out.push({head:h.id,stem:s.id,staves:[st.id],rows:[near.index,far.index],branch,evidence,edges:[first.id,middle.id,last.id,end.id,branch.row,branch.arm]})
	}
	return out
}
module.exports={candidates}
