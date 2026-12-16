'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,ids)=>edges.get(e.id).some(i=>ids.includes(i))
	for(const s of r.stems){
		if(s.heads.length||!s.headPoint||!s.beams.some(i=>r.beams.some(b=>b.id===i&&b.stems.includes(s.id)&&
			b.stems.some(k=>r.stems.some(t=>t.id===k&&t.heads.length&&t.beams.includes(i))))))continue
		const rows=r.staves.find(t=>t.id===s.staff).rows
		for(const e of g.edges.filter(t=>on(t,s.lineIds)))for(const j of [e.a,e.b]){
			const v=other(e,j)
			if(g.nodes[j].masses.length||!g.nodes[v].through.some(pair=>pair.includes(e.id)))continue
			for(const [i,row] of rows.entries()){
				const rails=arms(j).filter(q=>q!==e&&on(q,row.lineIds))
				if(rails.length!==2)continue
				const extra=arms(j).filter(q=>q!==e&&!rails.includes(q))
				if(extra.length&&(!only(extra)||arms(other(extra[0],j)).length!==1||!on(extra[0],s.lineIds)))continue
				const across=arms(v).filter(q=>q!==e&&rows.some((a,k)=>Math.abs(i-k)===1&&on(q,a.lineIds)))
				if(across.length!==2||!g.nodes[v].through.some(pair=>pair.includes(e.id)&&across.every(q=>!pair.includes(q.id))))continue
				const side=only(rails.filter(q=>arms(other(q,j)).length===2))
				if(!side)continue
				const bend=other(side,j),back=only(arms(bend).filter(q=>q!==side))
				if(g.nodes[bend].masses.length||!back||!on(back,row.lineIds))continue
				const proof=[e,...rails,...extra,back,...across]
				if(!proof.every(q=>supported([q],g.nodes,im)))continue
				out.push({stem:s.id,staff:s.staff,j,bend,edge:side.id,edges:proof.map(q=>q.id)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(q.stem===p.stem||q.bend===p.bend)))
}
function apply({res,relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),id=1+Math.max(-1,...r.heads.map(t=>t.id))
	const points=res.graph.edges[p.edge].points,[x,y]=points[Math.floor(points.length/2)]
	const shared={hypothesis:true,staff:p.staff,source:'pen-row-bend'}
	r.heads.push({...shared,id,x,y,stems:[s.id],size:[0,0],pos:null,duration:null,alternatives:[{fill:'unresolved'}]})
	s.heads.push(id)
	r.links.headStem.push({stemId:s.id,headId:id,contact:'branch',hypothesis:true})
	r.signals.push({...shared,kind:'cap-ambiguu',heads:[id],stems:[s.id],proof:p})
}
module.exports={candidates,apply}
