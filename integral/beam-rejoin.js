'use strict'
const {supported}=require('./anchor-cycle')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const sites=es=>new Set(es.flatMap(ends))

// A beam with no assigned primitive may lie on a staff row. Both
// endpoint nodes must belong to that same row and every member must
// have an actual edge on it. Keep the row in the staff graph.
function sharedRow({r,g,edges,rows},members,bar,im){
	const ss=r.stems.filter(s=>members.includes(s.id))
	const options=[]
	for(const [line,row] of rows){
		if(!row.startsWith(ss[0].staff+'/'))continue
		const es=edges.get(line),vs=[...sites(es)]
		if(![1,2].every(k=>vs.some(v=>g.nodes[v].x===bar['x'+k]&&g.nodes[v].y===bar['y'+k])))continue
		const owners=r.stems.filter(s=>s.lineIds.some(i=>es.some(e=>e.a!==e.b&&e.lineIds.includes(i))))
		if(owners.length!==ss.length||!ss.every(s=>owners.includes(s)))continue
		if(!supported(es,g.nodes,im)||r.beams.some(t=>t.lineIds.includes(line)))continue
		options.push({beam:bar.id,line,stems:members.filter(i=>!bar.stems.includes(i))})
	}
	if(options.length===1)return options[0]
}
// A staff edge alone may belong to a neighbouring stem. Remove the
// junction and look for two separate beam arms, each leaving through
// its own edge and reaching a different carrier.
function interior(es,shared,ss){
	const owns=(s,e)=>s.lineIds.some(i=>e.lineIds.includes(i))
	for(const v of sites(shared)){
		const arms=[]
		for(const start of es){
			if(start.a===start.b||!ends(start).includes(v)||shared.includes(start)||ss.some(s=>owns(s,start)))continue
			const nodes=new Set(ends(start).filter(i=>i!==v)),owners=new Set()
			for(const n of nodes)for(const e of es){
				if(!ends(e).includes(n)||ends(e).includes(v))continue
				for(const i of ends(e))nodes.add(i)
				for(const s of ss)if(owns(s,e))owners.add(s)
			}
			if(!owners.size)continue
			if(arms.some(t=>![...nodes].some(i=>t.nodes.has(i))&&![...owners].some(s=>t.owners.has(s))))return true
			arms.push({nodes,owners})
		}
	}
	return false
}
function rejoin({r,g,edges,isolated,rows},im){
	const out=[]
	for(const b of r.beams){
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length<2||ss.length!==b.stems.length||!ss.every(s=>s.heads.length&&s.beams.includes(b.id)))continue
		const groups=r.beamGroups.filter(ids=>ids.some(i=>b.stems.includes(i)))
		if(groups.length!==1||!b.stems.every(i=>groups[0].includes(i)))continue
		for(const line of b.lineIds){
			const es=edges.get(line),vs=sites(es)
			if(rows.has(line)||!ss.every(s=>s.lineIds.some(i=>edges.get(i).some(e=>ends(e).some(v=>vs.has(v))))))continue
			for(const s of isolated){
				if(!s.heads.length||ss.some(t=>t.staff!==s.staff||t.lineIds.some(i=>s.lineIds.includes(i))))continue
				if(s.headPoint&&[...vs].some(v=>g.nodes[v].x===s.headPoint[0]&&g.nodes[v].y===s.headPoint[1]))continue
				const ts=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
				const shared=ts.filter(e=>es.includes(e)&&e.a!==e.b)
				if(!shared.length)continue
				if(shared.every(e=>e.lineIds.some(i=>rows.has(i)))&&!interior(es,shared,ss))continue
				const own=ts.filter(e=>!es.includes(e))
				const contacts=[...sites(own)].filter(v=>vs.has(v)).sort((a,b)=>a-b)
				const paths=[]
				for(const a of contacts)for(const z of contacts){
					if(a>=z||!shared.some(e=>ends(e).includes(a)||ends(e).includes(z)))continue
					const route=xs=>singlePath(xs.map(e=>({ends:ends(e),e})),a,z)
					const shaft=route(own),beam=route(es)
					if(!shaft||!beam||shaft.vertices.slice(1,-1).some(v=>vs.has(v)))continue
					if(shaft.route.every(t=>t.e.lineIds.some(i=>rows.has(i))))continue
					paths.push({a,z,shaft:shaft.route.map(t=>t.e.id),beam:beam.route.map(t=>t.e.id)})
				}
				if(paths.length!==1||!supported(es,g.nodes,im)||!supported(ts,g.nodes,im))continue
				const missing=r.beams.filter(t=>!t.lineIds.length&&t.stems.some(i=>groups[0].includes(i)))
				const members=[...groups[0],s.id]
				const extensions=missing.map(t=>sharedRow({r,g,edges,rows},members,t,im))
				if(extensions.some(t=>!t))continue
				out.push({beam:b.id,stem:s.id,line,shared:shared.map(e=>e.id),path:paths[0],extensions})
			}
		}
	}
	return out.filter(c=>!out.some(t=>c!==t&&(t.stem===c.stem||t.beam===c.beam)))
}
module.exports={rejoin,interior}
