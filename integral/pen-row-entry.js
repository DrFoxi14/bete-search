'use strict'
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	let graph
	for(const s of r.stems){
		const h=r.heads.find(h=>h.id===only(s.heads))
		if(!h||h.staff==null||s.staff==null||h.staff===s.staff||only(h.stems)!==s.id||!s.headPoint||!s.freePoint)continue
		const from=only(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(!from||from.masses.length)continue
		if(!r.signals.some(t=>t.kind==='cap-prin-gol'&&only(t.heads)===h.id&&only(t.stems)===s.id))continue
		const sign=Math.sign(V(from)-V(h))
		const at=t=>t.a+t.b*U(h)
		const staves=r.staves.filter(t=>t.U0<=U(h)&&U(h)<=t.U1).sort((a,b)=>at(a.rows[0])-at(b.rows[0]))
		const i=staves.findIndex(t=>t.id===h.staff),next=staves[i+sign]
		if(!sign||i<0||next?.id!==s.staff)continue
		const row=next.rows[sign>0?0:next.rows.length-1],prev=staves[i].rows
		if(sign*(V(h)-at(sign>0?prev.at(-1):prev[0]))<=0||sign*(at(row)-V(h))<=0)continue
		graph??=require('./pen-motifs').primitives(res)
		const owns=(j,ids)=>graph.edges.get(j).some(k=>ids.includes(k))
		const path=[],seen=new Set()
		let node=from
		while(!seen.has(node.id)){
			seen.add(node.id)
			const forward=only((graph.at.get(node.id)||[]).map(e=>e.id).filter(j=>owns(j,s.lineIds)&&!path.includes(j)&&
				(!path.length||node.through.some(pair=>pair.includes(j)&&pair.includes(path.at(-1))))))
			if(forward===undefined)break
			path.push(forward)
			const across=only(node.through.filter(pair=>pair.length===2&&pair.every(j=>!path.includes(j)&&owns(j,row.lineIds))))
			const e=g.edges[forward],end=g.nodes[e.a+e.b-node.id]
			if(across){
				const evidence=path.concat(across)
				if(sign*(V(end)-V(node))>0&&supported(evidence.map(j=>g.edges[j]),g.nodes,im))
					out.push({head:h.id,stem:s.id,original:h.staff,staff:s.staff,entry:node.id,evidence,prior:h.pos??null})
				break
			}
			node=end
		}
	}
	return out
}
module.exports={candidates}
