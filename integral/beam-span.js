'use strict'
const {singlePath}=require('./chord-path')
const {circuit}=require('./beam-circuit')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))]
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]

// Find distinct contact vertices for the shafts. A single shared
// junction cannot witness a span, even if it belongs to every shaft.
function contacts(ports){
	const owners=new Map()
	function place(i,seen){
		for(const v of ports[i]){
			if(seen.has(v))continue
			seen.add(v)
			if(owners.has(v)&&!place(owners.get(v),seen))continue
			owners.set(v,i)
			return true
		}
		return false
	}
	if(!ports.every((_,i)=>place(i,new Set())))return
	const result=[]
	for(const [v,i] of owners)result[i]=v
	return result
}
function spans({r,g,edges,rows},im){
	const changes=[]
	for(const b of r.beams){
		if(b.lineIds.length<2||b.stems.length<2)continue
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length!==b.stems.length||!ss.every(s=>s.heads.length&&s.beams.includes(b.id)))continue
		const shafts=new Set(ss.flatMap(s=>s.lineIds))
		const shared=b.lineIds.filter(i=>shafts.has(i))
		if(!shared.length||!shared.every(i=>{
			const vs=sites(edges.get(i))
			return ss.some(s=>s.lineIds.includes(i)&&vs.some(v=>at(g.nodes[v],s.headPoint))&&vs.some(v=>at(g.nodes[v],s.freePoint)))
		}))continue
		if(!ss.every(s=>s.beamCount===s.beams.length||s.alternatives?.some(a=>a.beamCount===s.beams.length)))continue
		if(ss.some(s=>s.lineIds.some(i=>ss.some(t=>t!==s&&t.lineIds.includes(i)))))continue
		const options=[]
		for(const line of b.lineIds){
			if(shafts.has(line)||rows.has(line)||r.beams.some(t=>t!==b&&t.lineIds.includes(line)))continue
			const es=edges.get(line),vs=sites(es)
			const overlaps=ss.some(s=>vs.some(i=>at(g.nodes[i],s.headPoint)))
			// A primitive may own the shaft up to its tip. Its remaining
			// edges must independently link the two free ends.
			if(overlaps){
				const tips=ss.map(s=>vs.find(v=>at(g.nodes[v],s.freePoint)))
				const rest=es.filter(e=>!e.lineIds.some(i=>shafts.has(i)))
				if(tips.length!==2||tips.includes(undefined)||!singlePath(rest.map(e=>({ends:ends(e)})),...tips))continue
			}
			const other=b.lineIds.filter(i=>i!==line&&!shafts.has(i)).flatMap(i=>edges.get(i))
			if(r.stems.some(s=>!ss.includes(s)&&other.some(e=>e.lineIds.some(i=>s.lineIds.includes(i)))))continue
			const ports=ss.map(s=>{
				const ts=s.lineIds.flatMap(i=>edges.get(i))
				const own=sites(ts.filter(e=>!e.lineIds.some(i=>rows.has(i))||es.includes(e)))
				return vs.filter(v=>at(g.nodes[v],s.freePoint)||(!overlaps&&own.includes(v))).sort((a,b)=>a-b)
			})
			const vertices=contacts(ports)
			if(!vertices||!supported(es,g.nodes,im))continue
			options.push({beam:b.id,line,vertices,stems:ss.map(s=>s.id)})
		}
		if(options.length===1)changes.push(options[0])
	}
	return changes
}
// Two independently supported routes close on the same pair of
// shafts. A disconnected extension also crosses unrelated stems.
// Keep its original reading as an alternative on the detached shaft.
function disconnected(es){
	const reached=new Set(ends(es[0]))
	for(const v of reached)for(const e of es)if(ends(e).includes(v)){
		reached.add(e.a)
		reached.add(e.b)
	}
	return sites(es).some(v=>!reached.has(v))
}
function embedded({r,g,edges,rows},im){
	const out=[]
	for(const b of r.beams){
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length!==b.stems.length||!ss.every(s=>s.heads.length&&s.beams.length===1&&s.beams[0]===b.id))continue
		const pair=ss.filter(s=>s.beamCount===2),rest=ss.filter(s=>s.beamCount===1)
		if(pair.length!==2||!rest.length||pair.length+rest.length!==ss.length)continue
		const owns=(es,s)=>es.some(e=>e.lineIds.some(i=>s.lineIds.includes(i)))
		const tracks=b.lineIds.filter(i=>{
			const es=edges.get(i)
			return !rows.has(i)&&pair.every(s=>owns(es,s))&&!rest.some(s=>owns(es,s))&&supported(es,g.nodes,im)
		})
		if(tracks.length!==2)continue
		const paths=tracks.map(i=>edges.get(i)),joints=circuit(...paths)
		if(!joints||!contacts(pair.map(s=>joints.filter(v=>s.lineIds.some(i=>sites(edges.get(i)).includes(v))))))continue
		const other=b.lineIds.filter(i=>!tracks.includes(i))
		if(!other.length||!other.every(i=>{
			const es=edges.get(i)
			return es.length&&disconnected(es)&&!supported(es,g.nodes,im)&&r.stems.some(s=>!ss.includes(s)&&owns(es,s))
		}))continue
		if(!rest.every(s=>other.some(i=>owns(edges.get(i),s))))continue
		const groups=r.beamGroups.filter(ids=>ids.some(i=>b.stems.includes(i)))
		if(groups.length!==1||groups[0].length!==ss.length||!ss.every(s=>groups[0].includes(s.id)))continue
		out.push({beam:b.id,tracks,joints,stems:pair.map(s=>s.id),detached:rest.map(s=>s.id),other})
	}
	return out
}
module.exports={spans,contacts,embedded,disconnected}
