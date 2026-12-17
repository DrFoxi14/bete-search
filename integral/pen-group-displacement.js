'use strict'
const {pixels}=require('./gap-mass')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const at=v=>g.edges.filter(e=>e.a===v||e.b===v)
	for(const s of r.stems){
		if(!s.beams.length||s.heads.length!==1||!s.headPoint)continue
		const h=r.heads.find(h=>h.id===s.heads[0]),staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||h?.staff!==s.staff||only(h.stems)!==s.id)continue
		const ledger=only(r.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.includes(h.id)&&t.touches?.stems.includes(s.id)))
		if(ledger?.edges.length!==2)continue
		const tip=only(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(!tip||tip.degree!==1)continue
		const end=only(at(tip.id))
		if(!end)continue
		const joint=g.nodes[end.a+end.b-tip.id]
		const arms=ledger.edges.map(i=>g.edges[i])
		if(!joint.through.some(pair=>ledger.edges.every(i=>pair.includes(i)))||
			!arms.every(e=>[e.a,e.b].includes(joint.id)&&g.nodes[e.a+e.b-joint.id].degree===1))continue
		const shaft=only(at(joint.id).filter(e=>e!==end&&!arms.includes(e)))
		if(!shaft||![end,shaft].every(e=>e.lineIds.some(i=>s.lineIds.includes(i))))continue
		const evidence=[end,shaft,...arms]
		if(!supported(evidence,g.nodes,im))continue
		const side=Math.sign(V(h)-V(tip)),row=side<0?staff.rows[0]:staff.rows.at(-1)
		const D=p=>side*(V(p)-row.a-row.b*U(p))
		if(!(D(h)>D(tip)&&D(tip)>D(joint)&&D(joint)>0))continue
		const m=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
		if(!m?.runs.length)continue
		const seed=pixels(m)[0],w=im.width,index=([x,y])=>Math.round(y)*w+Math.round(x)
		const component=new Set([index(seed)])
		let lo=U(h),hi=lo,open=false
		for(const k of component){
			const x=k%w,y=Math.floor(k/w)
			if(!im.v[k]||D({x,y})<=0||k===index(s.headPoint)){open=true;break}
			lo=Math.min(lo,U({x,y}))
			hi=Math.max(hi,U({x,y}))
			for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
				if(i>=0&&i<w&&im.v[j*w+i])component.add(j*w+i)
			}
		}
		if(open||!pixels(m).every(p=>component.has(index(p))))continue
		const beam=r.beams.find(b=>{
			if(!s.beams.includes(b.id)||!b.stems.includes(s.id))return false
			const peers=r.heads.filter(t=>t.staff===s.staff&&t.stems.some(i=>i!==s.id&&b.stems.includes(i)))
			return peers.some(t=>lo<U(t)&&U(t)<U(tip))&&peers.some(t=>U(tip)<U(t)&&U(t)<hi)
		})
		if(!beam)continue
		out.push({staff:s.staff,stem:s.id,head:h.id,group:beam.id,mass:m.id,ledger:ledger.id,
			point:{x:tip.x,y:tip.y},evidence:evidence.map(e=>e.id),tip:tip.id,joint:joint.id})
	}
	return out
}
module.exports={candidates}
