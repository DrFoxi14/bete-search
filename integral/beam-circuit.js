'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>new Set(es.flatMap(ends))

// Only private edges may witness two different routes. A copied segment
// or a pair of trails meeting at a single junction is insufficient.
function pieces(es){
	const remaining=new Set(es),out=[]
	while(remaining.size){
		const nodes=new Set([remaining.values().next().value.a])
		for(const v of nodes)for(const e of remaining){
			if(e.a!==v&&e.b!==v)continue
			remaining.delete(e)
			nodes.add(e.a)
			nodes.add(e.b)
		}
		out.push(nodes)
	}
	return out
}
function circuit(a,b){
	const left=pieces(a.filter(e=>!b.includes(e))),right=pieces(b.filter(e=>!a.includes(e)))
	for(const x of left)for(const y of right){
		const common=[...x].filter(v=>y.has(v)).sort((i,j)=>i-j)
		if(common.length>1)return common
	}
}
function separate({r,g,edges,rows},im){
	const changes=[]
	for(const b of r.beams){
		if(b.lineIds.length!==2||b.stems.length<2||b.lineIds.some(i=>rows.has(i)))continue
		if(r.beams.some(t=>t!==b&&t.lineIds.some(i=>b.lineIds.includes(i))))continue
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length!==b.stems.length||!ss.every(s=>s.heads.length&&s.beams.includes(b.id)&&s.beamCount===s.beams.length+1))continue
		const tracks=b.lineIds.map(i=>edges.get(i))
		const joints=circuit(...tracks)
		if(!joints)continue
		const ports=ss.map(s=>sites(s.lineIds.flatMap(i=>edges.get(i))))
		if(!tracks.every(es=>{
			const vs=sites(es)
			return ports.every(p=>[...p].some(v=>vs.has(v)))&&supported(es,g.nodes,im)
		}))continue
		changes.push({parent:b.id,joints,parts:b.lineIds.map(line=>({line,stems:[...b.stems]}))})
	}
	return changes
}
module.exports={circuit,separate}
