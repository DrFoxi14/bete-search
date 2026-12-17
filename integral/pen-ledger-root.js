'use strict'
const {trace}=require('./pen-ledger-core')
const {supported}=require('./anchor-cycle')
function candidates(input,im,graph){
	const {res,relations:r}=input,g=res.graph,{at,edges}=graph
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set([...r.unexplained,...r.symbols].flatMap(t=>t.edges||[]))
	const out=[]
	for(const h of r.heads){
		const s=r.staves.find(t=>t.id===h.staff)
		if(!s||h.stems.length!==1||r.unexplained.some(t=>t.ledgerHeads?.includes(h.id)))continue
		const shaft=r.stems.find(t=>t.id===h.stems[0])
		if(shaft?.staff!==s.id||!shaft.heads.includes(h.id)||!shaft.headPoint)continue
		const side=V(h)<s.rows[0].a+U(h)*s.rows[0].b?-1:V(h)>s.rows.at(-1).a+U(h)*s.rows.at(-1).b?1:0
		if(!side)continue
		const row=side<0?s.rows[0]:s.rows.at(-1)
		const D=p=>side*(V(p)-row.a-row.b*U(p))
		const chord=shaft.heads.map(i=>r.heads.find(a=>a.id===i))
		if(chord.some(t=>!t||t.staff!==h.staff||t!==h&&D(t)>=D(h)))continue
		const roots=g.nodes.filter(t=>shaft.headPoint[0]===t.x&&shaft.headPoint[1]===t.y)
		if(roots.length!==1)continue
		const root=roots[0],branches=at.get(root.id)||[]
		if(root.masses.length||D(root)<=0||branches.length<3)continue
		const shafts=branches.filter(e=>edges.get(e.id).some(i=>shaft.lineIds.includes(i)))
		if(shafts.length!==1)continue
		const nodes=new Set([root]),tree=new Set()
		let open=false
		for(const v of nodes){
			if(v.masses.length||D(v)<=0){open=true;break}
			for(const e of at.get(v.id)){
				if(e===shafts[0])continue
				if(used.has(e.id)){open=true;break}
				tree.add(e)
				nodes.add(g.nodes[e.a+e.b-v.id])
			}
			if(open)break
		}
		if(open||tree.size!==nodes.size-1||!supported([...tree],g.nodes,im))continue
		const tips=[...nodes].filter(t=>at.get(t.id).length===1).sort((a,b)=>U(a)-U(b))
		if(tips.length<2)continue
		const l=tips[0],z=tips.at(-1)
		if(![h,...nodes].every(t=>t===l||t===z||U(l)<U(t)&&U(t)<U(z)))continue
		const route=trace(g,im,at,l.id,z.id)
		if(!route||route.edges.length===tree.size||route.edges.some(i=>!tree.has(g.edges[i])))continue
		const through=[...nodes].filter(t=>at.get(t.id).length>2).every(t=>{
			const pair=at.get(t.id).filter(e=>route.edges.includes(e.id))
			return pair.length===2&&t.through.some(ids=>pair.every(e=>ids.includes(e.id)))
		})
		const common=edges.get(route.edges[0]).filter(i=>route.edges.every(id=>edges.get(id).includes(i)))
		out.push({head:h.id,staff:s.id,stem:shaft.id,side,tips:[l.id,z.id],root:root.id,component:[...tree].map(e=>e.id),through,common,...route})
	}
	return out
}
module.exports={candidates}
