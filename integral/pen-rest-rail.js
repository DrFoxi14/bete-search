'use strict'
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const nodes=g.nodes
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const reserved=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds))
	const leaf=v=>at[v].length===1&&!nodes[v].masses.length
	const free=e=>!used.has(e.id)&&!e.lineIds.some(i=>reserved.has(i))
	const pair=(v,a,b)=>nodes[v].through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const pass=(v,e)=>{
		const pairs=nodes[v].through.filter(p=>p.includes(e.id))
		if(pairs.length===1)return at[v].find(t=>t!==e&&pairs[0].includes(t.id))
	}
	function path(start,e){
		const edges=[e]
		let v=other(e,start)
		while(at[v].length===2){
			const next=at[v].find(t=>t!==edges.at(-1))
			if(!next||edges.includes(next))return
			edges.push(next)
			v=other(next,v)
		}
		if(v!==start)return {v,edges,last:edges.at(-1)}
	}
	for(const {id:v} of nodes){
		if(at[v].length!==3||nodes[v].masses.length)continue
		const tips=at[v].filter(e=>leaf(other(e,v)))
		if(tips.length!==2)continue
		const first=path(v,at[v].find(e=>!tips.includes(e)))
		if(!first)continue
		const a=first.v,down=pass(a,first.last)
		if(!down)continue
		const top=at[a].filter(e=>e!==down&&e!==first.last)
		if(top.length!==2||!pair(a,...top))continue
		const leg=path(a,down)
		if(!leg)continue
		const b=leg.v,across=pass(b,leg.last)
		if(!across)continue
		const middle=path(b,across)
		if(!middle)continue
		const c=middle.v
		for(const next of at[c].filter(e=>e!==middle.last)){
			const end=path(c,next)
			if(!end)continue
			const d=end.v,bottom=at[d].filter(e=>e!==end.last)
			if(bottom.length!==2||!pair(d,...bottom)||new Set([a,b,c,d,v]).size!==5)continue
			const body=[...tips,...first.edges,...leg.edges,...middle.edges,...end.edges]
			if(!body.every(free)||body.some(e=>[e.a,e.b].some(i=>nodes[i].masses.length))||
				!supported(body,nodes,im))continue
			for(const st of r.staves){
				const j=(st.rows.length-1)/2
				const on=(e,k)=>e.lineIds.some(i=>st.rows[k]?.lineIds.includes(i))
				if(!top.every(e=>on(e,j-1))||!middle.edges.every(e=>on(e,j))||!bottom.every(e=>on(e,j+1)))continue
				const quarter=body.map(e=>e.id)
				const rails=[]
				for(const [u,inside,limb] of [[b,across,leg.last],[c,middle.last,next]]){
					const exits=at[u].filter(e=>e!==inside&&e!==limb&&on(e,j))
					if(exits.length!==1)continue
					const rail=path(u,exits[0])
					if(!rail||!rail.edges.every(e=>on(e,j)))continue
					const h=rail.v,carry=pass(h,rail.last)
					if(!carry||!on(carry,j)||at[h].length!==3||nodes[h].masses.length)continue
					const spur=at[h].find(e=>e!==rail.last&&e!==carry)
					if(!spur||!leaf(other(spur,h))||!free(spur)||on(spur,j))continue
					const tip=nodes[other(spur,h)],row=st.rows[j]
					const {n,d}=r.frame
					if(tip.x*n[0]+tip.y*n[1]>=row.a+row.b*(tip.x*d[0]+tip.y*d[1]))continue
					if(!supported([...rail.edges,spur,carry],nodes,im))continue
					rails.push({edge:spur.id,rail:rail.edges.map(e=>e.id),carry:carry.id})
				}
				out.push({staff:st.id,quarter,rails})
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.quarter.some(i=>p.quarter.includes(i))))
}
module.exports={candidates}
