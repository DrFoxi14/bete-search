'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds))
	const leaf=v=>at.get(v)?.length===1&&!g.nodes[v].masses.length
	for(const s of r.stems){
		if(s.heads.length<2)continue
		const st=r.staves.find(t=>t.id===s.staff)
		if(!st)continue
		const shaft=e=>edges.get(e.id).some(i=>s.lineIds.includes(i))
		const rows=e=>st.rows.flatMap((row,i)=>row.lineIds.some(k=>edges.get(e.id).includes(k))?[i]:[])
		const sites=[]
		for(const v of new Set(g.edges.filter(shaft).flatMap(e=>[e.a,e.b]))){
			const es=at.get(v),pair=es.filter(shaft)
			if(es.length!==4||pair.length!==2||g.nodes[v].masses.length)continue
			const axis=only(es.filter(e=>!shaft(e)&&rows(e).length))
			const arm=only(es.filter(e=>!shaft(e)&&!rows(e).length))
			if(!axis||!arm)continue
			const w=other(arm,v),ee=at.get(w)
			if(ee.length!==3||g.nodes[w].masses.length)continue
			const ret=only(ee.filter(e=>e!==arm&&rows(e).length))
			const tip=only(ee.filter(e=>e!==arm&&leaf(other(e,w))&&!rows(e).length))
			if(!ret||!tip||!edges.get(arm.id).some(i=>!used.has(i)&&edges.get(tip.id).includes(i)))continue
			const row=only(rows(axis).filter(i=>rows(ret).includes(i)))
			if(row===undefined)continue
			const end=other(tip,w),side=Math.sign(U(g.nodes[w])-U(g.nodes[v]))
			if(!side||side*(U(g.nodes[end])-U(g.nodes[w]))<=0||side*(U(g.nodes[other(axis,v)])-U(g.nodes[v]))>=0||
				side*(U(g.nodes[other(ret,w)])-U(g.nodes[w]))<=0)continue
			const proof=[...es,ret,tip]
			if(proof.some(e=>reserved.has(e.id))||!supported(proof,g.nodes,im))continue
			const pts=[...arm.points,...tip.points],xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
			const owners=r.heads.filter(h=>Math.min(...xs)<=h.x&&h.x<=Math.max(...xs)&&Math.min(...ys)<=h.y&&h.y<=Math.max(...ys))
			sites.push({v,w,end,row,side,owners,arm,tip,edges:proof.map(e=>e.id)})
		}
		for(const site of sites.filter(t=>!t.owners.length)){
			const anchor=only(sites.filter(t=>t.side===site.side&&Math.abs(t.row-site.row)===1&&t.owners.length===1&&
				s.heads.includes(t.owners[0].id)&&at.get(t.v).some(e=>shaft(e)&&other(e,t.v)===site.v)))
			if(!anchor)continue
			const n=g.nodes[site.w]
			if(!im.v[Math.round(n.y)*im.width+Math.round(n.x)])continue
			out.push({staff:s.staff,stem:s.id,anchor:anchor.owners[0].id,rows:[anchor.row,site.row],roots:[anchor.v,site.v],
				heads:[{x:n.x,y:n.y,node:n.id}],edges:[...new Set([...anchor.edges,...site.edges])]})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.heads[0].node===q.heads[0].node)))
}
function apply(input,p){
	require('./pen-chord-loops').apply(input,p,'pen-branch-repeat')
}
module.exports={candidates,apply}
