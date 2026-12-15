'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>new Set(es.flatMap(ends))
const at=(v,pt)=>pt&&v.x===pt[0]&&v.y===pt[1]
const overlap=(xs,ys)=>xs.some(x=>ys.includes(x))

// A short segment from the beam can stop at an ink junction. Follow it
// through the junction only when independent branches account for both
// head contacts and the continuing shaft crosses the same staff rows.
function continuations(ctx,s,bar,im){
	const {g,edges,free,rows}=ctx,out=[]
	const shaft=edges.get(s.lineId)
	const joints=[...sites(shaft)].filter(i=>at(g.nodes[i],s.headPoint))
	if(joints.length!==1||!shaft.some(e=>overlap(e.lineIds,bar.lineIds)&&ends(e).some(i=>at(g.nodes[i],s.freePoint))))return out
	const [joint]=joints
	const adjacent=g.edges.filter(e=>ends(e).includes(joint))
	for(const near of new Set(shaft.flatMap(e=>e.lineIds.filter(free)))){
		const arm=edges.get(near)
		if(!arm.some(e=>shaft.includes(e)&&ends(e).includes(joint)))continue
		const bands=new Set(arm.flatMap(e=>e.lineIds.filter(i=>rows.has(i)).map(i=>rows.get(i))))
		for(const e of adjacent){
			if(shaft.includes(e)||!arm.includes(e))continue
			for(const extension of e.lineIds.filter(i=>i!==near&&free(i))){
				const es=edges.get(extension)
				const cuts=es.flatMap(t=>t.lineIds.filter(i=>rows.has(i)).map(i=>rows.get(i)))
				if(!cuts.some(k=>k.startsWith(s.staff+'/')&&!bands.has(k)))continue
				for(const tip of sites(es)){
					if(g.nodes[tip].degree!==1||g.nodes[tip].masses.length)continue
					const end=es.find(t=>ends(t).includes(tip))
					const fork=ends(end).find(i=>i!==tip)
					if(fork===undefined||fork===joint)continue
					const path=singlePath(es.map(edge=>({ends:ends(edge),edge})),joint,fork)
					if(!path||!path.route.some(a=>a.edge.lineIds.some(i=>rows.has(i)&&!bands.has(rows.get(i)))))continue
					for(const far of g.edges.filter(t=>ends(t).includes(fork)&&!es.includes(t)).flatMap(t=>t.lineIds.filter(free))){
						if(far===near)continue
						const farEdges=edges.get(far)
						if(![...sites(farEdges)].some(i=>g.nodes[i].degree===1&&!g.nodes[i].masses.length))continue
						if(!farEdges.some(t=>t.lineIds.some(i=>rows.has(i)&&!bands.has(rows.get(i)))))continue
						if(![arm,farEdges,es,shaft].every(a=>supported(a,g.nodes,im)))continue
						if(!out.some(o=>o.extension===extension&&o.near===near&&o.far===far&&o.fork===fork))
							out.push({near,far,extension,joint,fork,route:path.route.map(a=>a.edge.id),bands:[...bands]})
					}
				}
			}
		}
	}
	return out
}

function branches(ctx,im){
	const {r,g,edges,raw,rows,free}=ctx,out=[]
	const sampled=i=>raw.get(i).points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)])
	for(const b of r.beams){
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length!==b.stems.length||!ss.every(s=>s.staff===ss[0].staff&&s.beams.length===1&&s.beams[0]===b.id&&s.lineIds.length===1))continue
		const anchors=ss.filter(s=>s.heads.length===2),missing=ss.filter(s=>!s.heads.length)
		if(!anchors.length||missing.length!==1||ss.some(s=>s.heads.length>2))continue
		const [stem]=missing,options=continuations(ctx,stem,b,im)
		if(options.length!==1)continue
		const proof=options[0],{near,far,extension,bands}=proof
		const reserved=[near,far,extension]
		if(!reserved.every(sampled))continue
		const additions=[{stem:stem.id,line:near},{stem:stem.id,line:far}]
		const crosses=e=>e.lineIds.some(i=>bands.includes(rows.get(i)))
		const partial=ss.filter(s=>s.heads.length===1)
		for(const s of partial){
			const es=edges.get(s.lineId),lines=new Set()
			for(const e of es){
				if(e.lineIds.some(i=>rows.has(i)))continue
				for(const i of e.lineIds){
					if(!free(i)||reserved.includes(i))continue
					const arm=edges.get(i)
					if(!arm.some(crosses)||!arm.some(t=>ends(t).some(j=>g.nodes[j].degree===1&&!g.nodes[j].masses.length)))continue
					if(!es.some(t=>overlap(t.lineIds,b.lineIds)&&overlap(ends(e),ends(t))))continue
					if(!sampled(i)||!supported(arm,g.nodes,im))continue
					lines.add(i)
				}
			}
			if(lines.size===1)additions.push({stem:s.id,line:[...lines][0]})
		}
		if(additions.length!==partial.length+2||new Set(additions.map(t=>t.line)).size!==additions.length)continue
		if(additions.some(t=>!raw.get(t.line).points.length))continue
		const lines=additions.map(t=>t.line)
		if(lines.some(i=>!edges.get(i).some(e=>!lines.some(j=>j!==i&&e.lineIds.includes(j)))))continue
		const massContact=(s,band)=>{
			const hs=r.heads.filter(h=>s.heads.includes(h.id))
			const ms=g.masses.filter(m=>hs.some(h=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&Math.round(h.x)>=a&&Math.round(h.x)<=b)))
			return edges.get(s.lineId).some(e=>e.lineIds.some(i=>rows.get(i)===band)&&ends(e).some(v=>ms.some(m=>g.nodes[v].masses.includes(m.id))))
		}
		const common=bands.filter(k=>anchors.every(s=>massContact(s,k)))
		if(!common.length)continue
		out.push({beam:b.id,stem:stem.id,proof,common,additions})
	}
	return out
}
module.exports={branches,continuations}
