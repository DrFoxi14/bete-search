'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const uniq=xs=>[...new Set(xs)]
const sites=es=>uniq(es.flatMap(ends))
const trace=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)

function nodesWithInk(g,m,i){
	const nodes=g.nodes.slice()
	const pixels=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,x)=>[x+a,y]))
	nodes[i]={...nodes[i],pixels:[...nodes[i].pixels,...pixels]}
	return nodes
}

function neighbours(ctx,im,incident,b,staff,side,path,rungs,ns){
	const {g,r,edges,free}=ctx,out=[]
	for(const order of [ns,ns.slice().reverse()]){
		for(const line of uniq(incident[order[0]].flatMap(e=>e.lineIds.filter(free)))){
			const shaft=edges.get(line)
			const tips=sites(shaft).filter(v=>incident[v].length===1&&!g.nodes[v].masses.length)
			if(tips.length!==2)continue
			for(const start of tips){
				const end=tips.find(i=>i!==start)
				const walk=trace(shaft,start,end)
				if(!walk)continue
				const inner=walk.vertices.slice(1,-1)
				if(inner.length<2||inner.length>=order.length||!inner.every((v,i)=>v===order[i]))continue
				const rest=order.slice(inner.length)
				const masses=g.masses.filter(m=>rest.every(i=>m.nodes.includes(i))&&
					r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id)&&!r.heads.some(h=>h.x===m.x&&h.y===m.y))
				if(masses.length!==1||inner.some(i=>masses[0].nodes.includes(i)))continue
				const [mass]=masses
				const ink=[...path.route.map(t=>t.e),...rungs.flat(),...walk.route.map(t=>t.e)]
				if(!supported(ink,nodesWithInk(g,mass,rest[0]),im))continue
				out.push({bar:b.id,staff:staff.id,side,line,start,end,inner,mass:mass.id,rest,
					reversed:order!==ns,rungs:rungs.flat().map(e=>e.id),route:walk.route.map(t=>t.e.id)})
			}
		}
	}
	return out
}

// Walk the neighbouring contacts on each row, starting from a
// complete bar. One shaft has free ends on both sides of the walk.
function ladders(ctx,im,incident){
	const {g,r,edges}=ctx,out=[]
	for(const b of r.barlines){
		const base=uniq(b.lineIds.flatMap(i=>edges.get(i)))
		const [a,z]=[[b.x1,b.y1],[b.x2,b.y2]].map(([x,y])=>sites(base).find(i=>g.nodes[i].x===x&&g.nodes[i].y===y))
		if(a===undefined||z===undefined)continue
		const path=trace(base,a,z)
		if(!path||!supported(path.route.map(t=>t.e),g.nodes,im))continue
		for(const staff of r.staves.filter(s=>b.staves.includes(s.id))){
			const U=i=>g.nodes[i].x*r.frame.d[0]+g.nodes[i].y*r.frame.d[1]
			const lanes=staff.rows.map(row=>uniq(row.lineIds.flatMap(i=>edges.get(i))))
			const visits=lanes.map(es=>path.vertices.filter(v=>incident[v].some(e=>es.includes(e)&&!path.route.some(t=>t.e===e))))
			if(visits.some(v=>v.length!==1))continue
			for(const side of [-1,1]){
				const rungs=visits.map(([v],i)=>incident[v].filter(e=>lanes[i].includes(e)&&(incident[other(e,v)].length>1||g.nodes[other(e,v)].masses.length)&&
					!path.route.some(t=>t.e===e)&&side*(U(other(e,v))-U(v))>0))
				if(rungs.some(a=>a.length!==1))continue
				const ns=rungs.map(([e],i)=>other(e,visits[i][0]))
				out.push(...neighbours(ctx,im,incident,b,staff,side,path,rungs,ns))
			}
		}
	}
	return out
}
// Follow the first two rungs away from the bar. The first leads to
// a free shaft with a returning terminal arm. The second must end
// in the very mass reached by that shaft through a shared primitive.
function pairs(ctx,im){
	const {g,r,edges,free}=ctx,out=[]
	const incident=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of ends(e))incident[v].push(e)
	for(const c of ladders(ctx,im,incident)){
		const st=r.staves.find(s=>s.id===c.staff)
		const rows=c.reversed?st.rows.slice().reverse():st.rows
		const U=v=>c.side*(g.nodes[v].x*r.frame.d[0]+g.nodes[v].y*r.frame.d[1])
		const first=c.inner[0],second=c.inner[1]
		const onward=(v,k)=>incident[v].filter(e=>e.lineIds.some(i=>rows[k].lineIds.includes(i))&&
			!c.route.includes(e.id)&&U(other(e,v))>U(v))
		const top=onward(first,0),lower=onward(second,1)
		if(top.length!==1||lower.length!==1)continue
		const crossing=other(top[0],first),contact=other(lower[0],second)
		const masses=g.masses.filter(m=>m.id!==c.mass&&m.nodes.includes(contact)&&
			r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id)&&!r.heads.some(h=>h.x===m.x&&h.y===m.y))
		if(masses.length!==1)continue
		const [m]=masses
		for(const line of uniq(incident[crossing].flatMap(e=>e.lineIds.filter(free)))){
			const shaft=edges.get(line)
			for(const leaf of sites(shaft).filter(v=>incident[v].length===1)){
				const arm=incident[leaf][0],joint=other(arm,leaf)
				const beams=arm.lineIds.filter(i=>i!==line&&free(i)&&edges.get(i).length===1)
				if(beams.length!==1||U(leaf)<=U(first)||U(leaf)>=U(crossing))continue
				const [beam]=beams
				for(const tip of sites(shaft).filter(v=>v!==leaf&&shaft.filter(e=>ends(e).includes(v)).length===1)){
					const walk=trace(shaft,joint,tip)
					if(!walk?.vertices.includes(crossing)||walk.route.length!==shaft.length-1)continue
					for(const branch of uniq(incident[tip].flatMap(e=>e.lineIds.filter(i=>free(i)&&i!==line)))){
						if(!edges.get(branch).some(e=>shaft.includes(e)))continue
						const links=edges.get(branch).filter(e=>ends(e).includes(tip)&&m.nodes.includes(other(e,tip)))
						if(links.length!==1)continue
						const ink=[...shaft,...top,...lower,...links,...c.route.map(i=>g.edges.find(e=>e.id===i))]
						const primitive={...links[0],points:ctx.raw.get(branch).points}
						if(!supported([...ink,primitive],nodesWithInk(g,m,contact),im))continue
						if(r.symbols.some(s=>s.edges?.some(i=>ink.some(e=>e.id===i))))continue
						out.push({...c,beam,leaf,joint,tip,branch,crossing,contact,peer:line,otherMass:m.id,
							ink:uniq(ink.map(e=>e.id)).sort((a,b)=>a-b),open:['beam','head']})
					}
				}
			}
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&([c.mass,c.otherMass].some(i=>[t.mass,t.otherMass].includes(i))||
		[c.line,c.peer,c.beam,c.branch].some(i=>[t.line,t.peer,t.beam,t.branch].includes(i)))))
}
module.exports={pairs}
