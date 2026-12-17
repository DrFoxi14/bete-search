'use strict'
const {pixels}=require('./gap-mass')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const {bridge}=require('./chord-contact-sharp')
function review({relations:r,res:{graph:g}},im){
	const {d,n}=r.frame,U=p=>d[0]*p.x+d[1]*p.y,V=p=>n[0]*p.x+n[1]*p.y
	const fragments=r.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.length)
	const trials=[]
	for(const s of r.stems){
		if(s.heads.length<2)continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id))
		if(hs.length!==s.heads.length||hs.some(h=>h.staff!==hs[0].staff||h.stems.length!==1||h.stems[0]!==s.id))continue
		const st=r.staves.find(t=>t.id===hs[0].staff)
		if(!st?.rows.length)continue
		for(const inner of hs){
			const sources=fragments.filter(t=>t.ledgerHeads.includes(inner.id))
			const lines=new Set(sources.flatMap(t=>t.lineIds))
			for(const line of lines){
				if(st.rows.some(t=>t.lineIds.includes(line))||s.lineIds?.includes(line))continue
				const pieces=sources.filter(t=>t.lineIds.includes(line))
				const edges=[...new Set(pieces.flatMap(t=>t.edges))].map(i=>g.edges[i])
				if(!edges.length||edges.some(e=>!e.lineIds.includes(line)))continue
				const nodes=[...new Set(edges.flatMap(e=>[e.a,e.b]))].map(i=>g.nodes[i])
				const ends=nodes.filter(t=>t.kind==='end')
				if(ends.length!==2)continue
				const [a,b]=ends.sort((p,q)=>U(p)-U(q))
				const enclosed=h=>U(a)<U(h)&&U(h)<U(b)
				if(!enclosed(inner))continue
				const ids=new Set(nodes.flatMap(t=>t.masses))
				if(ids.size!==1)continue
				const [mass]=ids,m=g.masses[mass]
				if(!m.runs.some(([y,x,z])=>Math.round(inner.y)===y&&x<=Math.round(inner.x)&&Math.round(inner.x)<=z))continue
				const paths=nodes.filter(t=>t.masses.includes(mass)).map(t=>bridge(t,inner,m,im))
				if(paths.some(p=>!p))continue
				const points=pixels(m).concat(paths.flat())
				if(!continuous([...edges.map(sampled),{a:a.id,b:b.id,points}],g.nodes,im))continue
				for(const outer of hs){
					if(inner===outer||!enclosed(outer)||pieces.some(t=>t.ledgerHeads.includes(outer.id)))continue
					const side=(p,row)=>V(p)-row.a-row.b*U(p)
					const above=st.rows.every(row=>side(outer,row)<side(inner,row)&&side(inner,row)<0)
					const below=st.rows.every(row=>side(outer,row)>side(inner,row)&&side(inner,row)>0)
					if(!above&&!below)continue
					trials.push({stem:s.id,staff:st.id,inner:inner.id,outer:outer.id,line,mass,paths,
						fragments:pieces.map(t=>t.id),edges:edges.map(e=>e.id),ends:[a.id,b.id]})
				}
			}
		}
	}
	const claims=trials.filter(q=>!trials.some(t=>t!==q&&t.outer===q.outer&&t.edges.some(i=>q.edges.includes(i))))
	return {claims,conditional:true,reconstructed:false}
}
function project(input,result,im){
	if(JSON.stringify(review(input,im))!==JSON.stringify(result))throw Error('Stale ledger span')
	const r=input.relations
	const unexplained=r.unexplained.map(t=>{
		if(t.class!=='linie-suplimentară')return t
		const spans=result.claims.filter(q=>q.fragments.includes(t.id))
		if(!spans.length)return t
		return {...t,ledgerHeads:[...t.ledgerHeads,...spans.map(q=>q.outer)],spans,hypothesis:true}
	})
	return {...input,relations:{...r,unexplained}}
}
module.exports={review,project}
