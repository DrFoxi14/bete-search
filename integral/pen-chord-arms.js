'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const used=new Set([...r.stems,...r.beams].flatMap(t=>t.lineIds))
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const leaf=v=>at.get(v)?.length===1&&!g.nodes[v].masses.length
	const branch=(v,incoming,line)=>{
		const es=[...new Set(at.get(v))]
		if(g.nodes[v].masses.length||es.some(e=>reserved.has(e.id)||edges.get(e.id).some(i=>rows.has(i)||used.has(i)))||!supported(es,g.nodes,im))return
		const shaft=es.filter(e=>edges.get(e.id).includes(line))
		const pairs=g.nodes[v].through.map(ids=>es.filter(e=>ids.includes(e.id)))
		const cross=only(pairs.filter(pair=>pair.length===2&&pair.every(e=>!shaft.includes(e)&&leaf(other(e,v)))&&
			edges.get(pair[0].id).some(i=>edges.get(pair[1].id).includes(i))))
		if(!cross)return
		const arms=es.filter(e=>!cross.includes(e)&&!shaft.includes(e))
		const arm=only(arms)
		if(!arm||arm.a===arm.b)return
		const w=other(arm,v),tips=at.get(w).filter(e=>e!==arm)
		if(!leaf(w)&&(tips.length!==2||!tips.every(e=>!reserved.has(e.id)&&leaf(other(e,w))&&edges.get(e.id).some(i=>edges.get(arm.id).includes(i)))||!supported(tips,g.nodes,im)))return
		const after=shaft.filter(e=>e!==incoming&&e.a!==e.b&&!leaf(other(e,v)))
		const terminal=only(shaft.filter(e=>e!==incoming&&leaf(other(e,v))))
		if(!terminal||after.length>1)return
		const pts=arm.points.slice(1,-1)
		if(!pts.length)return
		const [x,y]=pts[Math.floor(pts.length/2)]
		return {root:v,arm:arm.id,cross:cross.map(e=>e.id),tips:tips.map(e=>e.id),terminal:terminal.id,x,y,next:after[0]}
	}
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(q=>q.id===s.staff)
		if(!st||!h||h.staff!==s.staff||only(h.stems)!==s.id||!s.headPoint||!s.freePoint)continue
		const m=only(g.masses.filter(q=>q.x===h.x&&q.y===h.y))
		if(!m||!m.nodes.some(v=>xy(g.nodes[v]).join()===s.headPoint.join()&&at.get(v)?.some(e=>edges.get(e.id).some(i=>s.lineIds.includes(i)))))continue
		for(const v of m.nodes)for(const e of at.get(v)||[]){
			const line=only(edges.get(e.id)),u=other(e,v)
			if(line===undefined||rows.has(line)||used.has(line)||at.get(u).length<=1)continue
			const first=branch(u,e,line)
			if(!first?.next)continue
			const w=other(first.next,u),second=branch(w,first.next,line)
			if(!second||second.next||second.arm===first.arm)continue
			const sign=Math.sign(V(s.headPoint)-V(s.freePoint))
			const row=sign>0?st.rows.at(-1):st.rows[0]
			const levels=[xy(h),xy(g.nodes[u]),xy(g.nodes[w])].map(p=>sign*(V(p)-row.a-row.b*U(p)))
			if(!(levels[1]>0&&levels[1]>levels[0]&&levels[2]>levels[1]))continue
			const heads=[first,second].map(({next,...rest})=>rest)
			const side=heads.map(t=>U(xy(t))-U(xy(g.nodes[t.root])))
			if(side[0]*side[1]<=0||heads.some(t=>r.heads.some(q=>q.x===t.x&&q.y===t.y)))continue
			out.push({staff:s.staff,stem:s.id,line,heads,shaft:[e.id,first.next.id]})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||q.line===p.line)))
}
function apply(input,p){
	require('./pen-chord-loops').apply(input,p,'pen-chord-arms')
}
module.exports={candidates,apply}
