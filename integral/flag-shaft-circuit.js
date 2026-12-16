'use strict'
const {proposals,gap}=require('./flag-shaft-gap')
const {chain}=require('./beam-lanes')
const other=(e,v)=>e.a+e.b-v
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function hooks(ctx,im){
	const {g,r,rows,free}=ctx
	const xy=v=>[g.nodes[v].x,g.nodes[v].y]
	const U=v=>xy(v)[0]*r.frame.d[0]+xy(v)[1]*r.frame.d[1]
	const V=v=>xy(v)[0]*r.frame.n[0]+xy(v)[1]*r.frame.n[1]
	function terminal(base,arms,path,{incident,valid,strokes,byId}){
		const {root,tip,staff,flag}=base
		const at=path[1],dir=Math.sign(V(tip)-V(root))
		const labels=e=>e.lineIds.map(i=>rows.get(i)).filter(t=>t?.startsWith(staff+'/'))
		const options=[]
		for(const arm of arms){
			const body=arm.edges.map(i=>byId.get(i)),walk=chain(body)
			if(!walk||!valid(body)||walk.includes(root)||!walk.some(v=>g.masses[flag].nodes.includes(v)))continue
			if(r.symbols.some(t=>t.edges?.some(i=>arm.edges.includes(i))))continue
			// Shaft and flag reach separate ports of the same mass.
			// The staff row between them closes a circuit.
			const bridge=incident[at].filter(e=>labels(e).length&&walk.includes(other(e,at)))
			if(bridge.length!==1||!valid(bridge))continue
			const far=other(bridge[0],at)
			if(g.masses[flag].nodes.includes(far))continue
			for(const u of strokes){
				if(u.touches.beams.length||u.touches.barlines.length||u.edges.length!==1||u.assignedStem!=null||u.touches.heads.length||u.touches.stems.length||u.touches.masses.length)continue
				const edge=byId.get(u.edges[0])
				const leaves=[edge.a,edge.b].filter(v=>incident[v].length===1)
				if(leaves.length!==1)continue
				const [leaf]=leaves,joint=other(edge,leaf)
				if(dir*(V(joint)-V(tip))<=0||dir*(V(leaf)-V(joint))<=0)continue
				if((U(joint)-U(at))*(U(joint)-U(far))>=0)continue
				const sides=incident[joint].filter(e=>e!==edge)
				if(sides.length!==2||!valid([edge])||sides.some(e=>!valid([e])))continue
				const rails=sides[0].lineIds.filter(i=>sides[1].lineIds.includes(i))
				const row=labels(sides[0]).filter(t=>labels(sides[1]).includes(t))
				const fork=sides.every(e=>incident[other(e,joint)].length===1)&&rails.some(free)
				if(!fork&&row.length!==1)continue
				const crossing=gap(ctx,im,staff,xy(tip),xy(joint))
				if(!crossing||row.includes(crossing)||base.labels.includes(crossing))continue
				if(r.symbols.some(t=>t.edges?.includes(edge.id)||t.lineIds?.some(i=>edge.lineIds.includes(i))))continue
				options.push({...base,body:sorted(arm.edges),arm:arm.id,bridge:bridge[0].id,headStroke:u.id,
					headEdge:edge.id,joint,leaf,fork,sides:sorted(sides.map(e=>e.id)),crossing})
			}
		}
		return options
	}
	const out=proposals(ctx,im,terminal)
	return out.filter(p=>!out.some(q=>q!==p&&(p.headEdge===q.headEdge||p.flag===q.flag||p.line===q.line))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks}
