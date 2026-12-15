'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const vertices=es=>[...new Set(es.flatMap(ends))]
const at=(p,q)=>p.x===q[0]&&p.y===q[1]
const path=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)

// A free primitive runs from the known tip to a second shaft.
// The return path lies on a row. Its independent ink stops before
// reaching the known shaft, so retain it only as a possible hook.
function returns({g,r,edges,free,rows,isolated},im){
	const incident=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of ends(e))incident[v].push(e)
	const out=[]
	for(const s of isolated){
		if(!s.freePoint||!s.heads.length)continue
		const base=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
		const tips=vertices(base).filter(i=>at(g.nodes[i],s.freePoint))
		if(tips.length!==1)continue
		const [tip]=tips
		const row=i=>rows.get(i)?.startsWith(s.staff+'/')
		for(const beam of new Set(incident[tip].flatMap(e=>e.lineIds.filter(free)))){
			const span=edges.get(beam)
			if(!span.some(e=>ends(e).includes(tip)&&e.lineIds.some(i=>s.lineIds.includes(i))))continue
			for(const line of new Set(span.flatMap(e=>e.lineIds.filter(i=>i!==beam&&free(i))))){
				const shaft=edges.get(line)
				const shared=span.filter(e=>shaft.includes(e))
				if(!shared.length)continue
				const bare=span.filter(e=>!shared.includes(e))
				const joints=vertices(bare).filter(v=>vertices(shared).includes(v))
				if(joints.length!==1)continue
				const [joint]=joints,bridge=path(bare,tip,joint)
				if(!bridge||bridge.route.length!==bare.length)continue
				const leaves=vertices(shaft).filter(v=>incident[v].length===1&&!g.nodes[v].masses.length)
				if(leaves.length!==1)continue
				const [leaf]=leaves,stem=path(shaft,joint,leaf)
				if(!stem||!shared.every(e=>stem.route.some(a=>a.e===e)))continue
				const route=stem.route.map(a=>a.e)
				if(route.some(e=>e.lineIds.some(i=>!free(i)))||!supported([...bare,...route],g.nodes,im))continue
				for(const v of stem.vertices.slice(1,-1)){
					for(const arm of incident[v].filter(e=>!route.includes(e)&&shaft.includes(e)&&e.lineIds.some(row))){
						for(const hook of arm.lineIds.filter(i=>i!==line&&free(i))){
							const part=edges.get(hook)
							const lane=arm.lineIds.find(row)
							const back=vertices(base).filter(i=>i!==tip&&incident[i].some(e=>e.lineIds.includes(lane)))
							for(const u of back){
								const ret=path(edges.get(lane),v,u),side=path(base,tip,u)
								if(!ret||!side||ret.route[0].e!==arm||!ret.route.every(a=>a.e.lineIds.includes(lane)))continue
								const run=ret.route.map(a=>a.e)
								if(!part.every(e=>run.slice(0,part.length).includes(e))||part.length>=run.length)continue
								if(!run.at(-1).lineIds.some(i=>s.lineIds.includes(i)))continue
								const circuit=[...bridge.vertices,...stem.vertices.slice(1,stem.vertices.indexOf(v)),...ret.vertices,...side.vertices.slice(1,-1)]
								if(new Set(circuit).size!==circuit.length)continue
								if(!supported([...run,...side.route.map(a=>a.e),...bare,...route],g.nodes,im))continue
								out.push({peer:s.id,staff:s.staff,tip,joint,leaf,branch:v,back:u,beam,line,hook,lane,
									route:route.map(e=>e.id),bridge:bridge.route.map(a=>a.e.id),returnPath:run.map(e=>e.id),side:side.route.map(a=>a.e.id)})
							}
						}
					}
				}
			}
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.peer===c.peer||[t.beam,t.line,t.hook].some(i=>[c.line,c.beam,c.hook].includes(i)))))
}
module.exports={returns}

// The original endpoint is a mass on a row, with only the shaft
// and that row incident. Look for an independent two-tip stroke
// on the next witnessed crossing. Never draw the missing connector.
function detached({r,g,edges,free,rows},c,im){
	const s=r.stems.find(s=>s.id===c.peer)
	if(s.heads.length!==1||!s.headPoint)return
	const h=r.heads.find(h=>h.id===s.heads[0])
	if(h.stems.length!==1||r.links.accidentalHead.some(a=>a.head===h.id))return
	const mass=g.masses.find(m=>m.x===h.x&&m.y===h.y)
	if(!mass||!mass.nodes.some(i=>at(g.nodes[i],s.headPoint)))return
	const onStaff=i=>rows.get(i)?.startsWith(s.staff+'/')
	const boundary=g.edges.filter(e=>ends(e).some(i=>mass.nodes.includes(i)))
	const contacts=boundary.filter(e=>!e.lineIds.some(i=>s.lineIds.includes(i)))
	const cross=[...new Set(contacts.flatMap(e=>e.lineIds.filter(onStaff)))]
	if(cross.length!==1||!contacts.every(e=>e.lineIds.includes(cross[0])))return
	const end=g.edges.find(e=>e.id===c.route.at(-1))
	const last=ends(end).find(i=>i!==c.leaf)
	const choices=[]
	for(const link of edges.get(c.line)){
		if(!ends(link).includes(last))continue
		const center=ends(link).find(i=>i!==last)
		for(const line of link.lineIds.filter(i=>i!==c.line&&free(i))){
			if(r.heads.some(t=>t.lineId===line))continue
			const es=edges.get(line),arms=es.filter(e=>e!==link)
			if(arms.length!==2||!arms.every(e=>ends(e).includes(center)))continue
			const tips=vertices(arms).filter(v=>v!==center)
			if(tips.length!==2||tips.some(v=>g.edges.some(e=>!arms.includes(e)&&ends(e).includes(v))))continue
			if(vertices(arms).some(i=>g.nodes[i].masses.length))continue
			const lanes=link.lineIds.filter(onStaff)
			if(lanes.length!==1||rows.get(lanes[0])===rows.get(cross[0]))continue
			if(!edges.get(cross[0]).some(e=>ends(e).some(i=>mass.nodes.includes(i))&&
				ends(e).some(i=>edges.get(c.line).some(t=>c.route.includes(t.id)&&ends(t).includes(i))&&!mass.nodes.includes(i))))continue
			if(!supported([...es,end],g.nodes,im))continue
			choices.push({head:h.id,mass:mass.id,center,line,link:link.id,arms:arms.map(e=>e.id).sort((a,b)=>a-b),
				row:lanes[0],previous:cross[0],directContact:false})
		}
	}
	if(choices.length===1)return choices[0]
}
module.exports.detached=detached
