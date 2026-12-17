'use strict'
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const other=(e,v)=>e.a+e.b-v
function terminal(g,s,start,first){
	const edges=[first],seen=new Set([start])
	let i=other(first,start)
	while(!seen.has(i)){
		seen.add(i)
		const node=g.nodes[i]
		if(node.masses.length)return
		if(node.kind==='end'){
			if(node.x===s.freePoint[0]&&node.y===s.freePoint[1])return edges
			return
		}
		const last=edges.at(-1),pairs=node.through.filter(p=>p.includes(last.id))
		if(pairs.length!==1)return
		const next=g.edges[pairs[0].find(j=>j!==last.id)]
		if(!next?.lineIds.includes(s.lineId)||next.a===next.b)return
		edges.push(next)
		i=other(next,i)
	}
}
// A lone branch between staff rows on the head side of a bare shaft.
// The through-pair must continue to the free end, not to an attachment.
function leaves(g,r,at,im){
	const {d,n}=r.frame,U=p=>d[0]*p.x+d[1]*p.y,V=p=>n[0]*p.x+n[1]*p.y
	const out=[],index=new Map()
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||!s.heads.length||s.lineId==null)continue
		if(!index.has(s.lineId))index.set(s.lineId,[])
		index.get(s.lineId).push(s)
	}
	for(const tip of g.nodes){
		if(tip.kind!=='end'||tip.masses.length||at[tip.id].length!==1)continue
		const [branch]=at[tip.id],root=other(branch,tip.id),p=g.nodes[root]
		if(r.heads.some(h=>h.source==='chord-row-continuation'&&h.proof?.branch===branch.id))continue
		if(p.masses.length||r.symbols.some(t=>t.edges?.includes(branch.id)))continue
		for(const pair of p.through){
			const shaft=pair.map(i=>g.edges[i])
			if(shaft.includes(branch)||shaft.some(e=>e.a===e.b))continue
			const arms=at[root].filter(e=>e!==branch&&!shaft.includes(e)&&e.a!==e.b)
			const [a,b]=shaft.map(e=>g.nodes[other(e,root)])
			if((V(a)-V(p))*(V(b)-V(p))>=0)continue
			for(const line of shaft[0].lineIds)for(const s of index.get(line)||[]){
				if(!shaft[1].lineIds.includes(line))continue
				const st=r.staves.find(t=>t.id===s.staff)
				if(!st?.rows.length)continue
				const slot=st.rows.filter(row=>row.a+row.b*U(tip)<V(tip)).length
				if(!slot||slot===st.rows.length)continue
				if(arms.length&&!(arms.length===2&&st.rows.some(row=>arms.every(e=>e.lineIds.some(i=>row.lineIds.includes(i))))))continue
				const free={x:s.freePoint[0],y:s.freePoint[1]},anchor={x:s.headPoint[0],y:s.headPoint[1]}
				if((V(anchor)-V(p))*(V(free)-V(p))>=0)continue
				const heads=r.heads.filter(h=>s.heads.includes(h.id))
				if(heads.length!==s.heads.length||heads.some(h=>h.staff!==s.staff||!h.stems.includes(s.id)||
					(U(h)-U(anchor))*(U(tip)-U(p))<=0))continue
				const next=shaft.find(e=>(V(g.nodes[other(e,root)])-V(p))*(V(free)-V(p))>0)
				const path=terminal(g,s,root,next)
				if(!path)continue
				const edges=[branch,...shaft,...path.slice(1),...arms]
				if(!continuous(edges.map(sampled),g.nodes,im))continue
				const points=sampled(branch).points,[x,y]=points[Math.floor(points.length/2)]
				out.push({via:'leaf',stem:s.id,staff:s.staff,root,tip:tip.id,branch:branch.id,
					x,y,edges:edges.map(e=>e.id),crossings:[]})
			}
		}
	}
	return out
}
module.exports={leaves,terminal}
