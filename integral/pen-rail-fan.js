'use strict'
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const used=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.assignedStem==null&&t.touches&&
		!['heads','stems','beams','barlines'].some(k=>t.touches[k]?.length)&&!t.edges.some(i=>used.has(i)))
	const ids=es=>es.map(e=>e.id)
	const ends=t=>t.edges.flatMap(i=>[g.edges[i].a,g.edges[i].b])
	const leaf=i=>at[i].length===1&&!g.nodes[i].masses.length
	const free=es=>es.every(e=>!used.has(e.id))&&supported(es,g.nodes,im)
	const on=(e,row)=>row.lineIds.some(i=>e.lineIds.includes(i))
	// A closed excursion above the middle row, returning to the same
	// junction as the terminal branches. The staff continues through it.
	for(const v of g.nodes){
		const pair=only(v.through)
		if(!pair||v.masses.length)continue
		const rails=pair.map(i=>g.edges[i]),arms=at[v.id].filter(e=>!pair.includes(e.id))
		const tips=arms.filter(e=>leaf(other(e,v.id))),loop=arms.filter(e=>!tips.includes(e))
		if(!tips.length||loop.length!==2)continue
		const cycle=[loop[0]]
		let i=other(loop[0],v.id)
		while(i!==v.id&&at[i].length===2&&!g.nodes[i].masses.length){
			const e=at[i].find(t=>t!==cycle.at(-1))
			if(!e||cycle.includes(e))break
			cycle.push(e)
			i=other(e,i)
		}
		if(i!==v.id||cycle.at(-1)!==loop[1]||!free(cycle)||!free(rails))continue
		// Subpixel leaf centres can round onto paper. Use the recorded
		// raster endpoints plus every interior sample for these branches.
		if(!free(tips.map(e=>({...e,points:e.points.slice(1,-1)}))))continue
		for(const st of r.staves){
			const j=(st.rows.length-1)/2,row=st.rows[j],{d,n}=r.frame
			if(!row||!rails.every(e=>on(e,row)))continue
			const above=p=>p.x*n[0]+p.y*n[1]<row.a+row.b*(p.x*d[0]+p.y*d[1])
			if(!above(v)||!tips.every(e=>above(g.nodes[other(e,v.id)])))continue
			const half=ids([...tips,...cycle])
			if(!half.every(k=>strokes.some(s=>s.edges.includes(k))))continue
			// A second independent stroke crosses the next row. Its
			// other end and an isolated terminal both enter one mass.
			const neighbors=[]
			for(const rail of rails){
				const a=other(rail,v.id),mass=only(g.nodes[a].masses)
				if(mass===undefined)continue
				const m=g.masses[mass]
				const linked=only(strokes.filter(t=>t.touches.masses?.includes(mass)&&ends(t).includes(a)&&
					[j,j+1].every(k=>t.touches.rows.some(([s,b])=>s===st.id&&b===k))))
				if(!linked||!ends(linked).some(leaf))continue
				const terminal=only(strokes.filter(t=>t!==linked&&t.edges.length===1&&ends(t).some(leaf)&&
					ends(t).some(i=>m.nodes.includes(i))&&ends(t).every(i=>at[i].length===1)))
				if(!terminal)continue
				const edges=[...terminal.edges,...linked.edges]
				if(!free(edges.map(i=>g.edges[i]).slice(1))||!free([g.edges[terminal.edges[0]]]))continue
				// Keep the free extension beyond the second crossing as
				// disputed ink. Only the mass and inter-row path are common.
				const crossing=only(ends(linked).filter((i,k,all)=>all.indexOf(i)===k&&i!==a&&
					at[i].filter(e=>!linked.edges.includes(e.id)&&on(e,st.rows[j+1])).length===2))
				if(crossing===undefined)continue
				const continuation=only(linked.edges.filter(i=>{
					const e=g.edges[i]
					return [e.a,e.b].includes(crossing)&&leaf(other(e,crossing))
				}))
				if(continuation===undefined)continue
				neighbors.push({edges:edges.filter(i=>i!==continuation),continuation,mass,strokes:[terminal.id,linked.id]})
			}
			out.push({staff:st.id,half,rails:pair,neighbors})
		}
	}
	// The two strokes of a flagged note share a fork and pass different
	// junctions of the same row. Only the shaft reaches the head fan.
	for(const t of strokes){
		const fork=ends(t).filter(i=>at[i].length===3&&ends(t).filter(j=>j===i).length===1)
		for(const start of fork){
			const tip=only(at[start].filter(e=>leaf(other(e,start))))
			if(!tip)continue
			const arm=only(strokes.filter(q=>q!==t&&ends(q).includes(start)&&ends(q).some(leaf)&&
				q.touches.rows?.length&&q.touches.rows.every(([s,j])=>t.touches.rows.some(([k,b])=>k===s&&j===b))))
			if(!arm||arm.edges.includes(tip.id)||t.edges.includes(tip.id))continue
			const staff=only(t.staves)
			if(staff==null||only(arm.staves)!==staff)continue
			const rows=r.staves.find(s=>s.id===staff).rows
			const bridges=g.edges.filter(e=>![...t.edges,...arm.edges].includes(e.id)&&ends(t).includes(e.a)!==ends(t).includes(e.b)&&
				(ends(arm).includes(e.a)||ends(arm).includes(e.b))&&e.a!==start&&e.b!==start&&rows.some(row=>on(e,row)))
			if(!bridges.length)continue
			const tail=only(ends(t).filter(i=>i!==start&&at[i].length===2&&ends(t).filter(j=>j===i).length===1))
			if(tail===undefined)continue
			const shaft=t.edges.map(i=>g.edges[i]),extra=[]
			let v=tail
			while(at[v].length===2){
				const e=at[v].find(e=>!shaft.includes(e)&&!extra.includes(e))
				if(!e)break
				extra.push(e)
				v=other(e,v)
			}
			const pass=only(g.nodes[v].through.filter(pair=>pair.includes(extra.at(-1)?.id)))
			if(!pass)continue
			const body=g.edges[pass.find(i=>i!==extra.at(-1).id)],w=other(body,v)
			const side=only(at[v].filter(e=>!pass.includes(e.id)))
			if(!side)continue
			const fan=at[w].filter(e=>e!==body&&leaf(other(e,w)))
			const exit=only(at[w].filter(e=>e!==body&&!fan.includes(e)))
			if(fan.length<2||!exit||!rows.some(row=>on(side,row)&&on(exit,row)))continue
			const ink=[...shaft,...extra,body,...fan,...arm.edges.map(i=>g.edges[i]),tip,...bridges]
			if(!free(ink))continue
			const lines=shaft[0].lineIds.filter(k=>shaft.every(e=>e.lineIds.includes(k)))
			if(lines.length!==1)continue
			// End the shaft where its own primitive ends. A further
			// turn into the head is still part of the contact proof.
			const line=lines[0],contact=[]
			let end=tail
			for(const e of extra){
				if(contact.length||!e.lineIds.includes(line))contact.push(e)
				else{
					shaft.push(e)
					end=other(e,end)
				}
			}
			out.push({staff,start,v,w,end,shaft:ids(shaft),contact:ids([...contact,body]),flag:arm.id,edges:ids(ink),line})
		}
	}
	return out
}
module.exports={candidates}
