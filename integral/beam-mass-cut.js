'use strict'
const {supported}=require('./anchor-cycle')
const {contacts}=require('./beam-span')
const unique=a=>[...new Set(a)].sort((a,b)=>a-b)
const sites=es=>unique(es.flatMap(e=>[e.a,e.b]))
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]

// A mass can join disconnected skeleton ends only through its own
// foreground pixels. Include each run independently, never interpolate
// from one run to the next.
function evidence({edges,g},line,im){
	const es=edges.get(line)
	if(!es.length)return
	const vs=sites(es),ms=unique(vs.flatMap(v=>g.nodes[v].masses))
	const runs=ms.flatMap(i=>g.masses[i].runs.map(([y,x,z])=>({a:vs[0],b:vs[0],points:[[x,y],[z,y]]})))
	if(!supported(es.concat(runs),g.nodes,im))return
	return {line,vs,ms,es}
}
function partitions(options,remaining){
	if(!remaining.length)return [[]]
	const answers=[]
	for(const opt of options){
		if(!opt.stems.includes(remaining[0])||!opt.stems.every(i=>remaining.includes(i)))continue
		for(const rest of partitions(options,remaining.filter(i=>!opt.stems.includes(i)))){
			answers.push([opt,...rest])
			if(answers.length>1)return answers
		}
	}
	return answers
}
function proposal(ctx,group,im){
	const {r,g,edges,rows}=ctx
	const ss=r.stems.filter(s=>group.includes(s.id))
	if(ss.length!==group.length||!ss.every(s=>s.heads.length&&s.staff===ss[0].staff&&[1,2].includes(s.beamCount)))return
	const bars=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
	if(!bars.every(b=>b.stems.every(i=>group.includes(i))))return
	const roots=bars.filter(b=>b.stems.length===group.length&&group.every(i=>b.stems.includes(i)))
	if(roots.length!==1||!ss.some(s=>s.beams.length!==s.beamCount))return
	const [root]=roots
	if(r.unexplained.some(u=>u.kind!=='masă'&&u.touches?.beams?.some(i=>bars.some(b=>b.id===i))))return
	const blocked=new Set([...r.barlines,...r.beams.filter(b=>!bars.includes(b))].flatMap(b=>b.lineIds))
	const shafts=new Map()
	for(const s of ss){
		const es=s.lineIds.filter(i=>!root.lineIds.includes(i)).flatMap(i=>edges.get(i))
		const tips=sites(es).filter(v=>at(g.nodes[v],s.freePoint))
		if(tips.length!==1)return
		shafts.set(s,{es,tip:tips[0]})
	}
	function ports(track,s,primary){
		const {es,tip}=shafts.get(s)
		const through=track.vs.filter(v=>g.nodes[v].masses.some(i=>g.nodes[tip].masses.includes(i)))
		const shared=track.es.filter(e=>es.includes(e))
		if(!primary)return unique([...through,...sites(shared)])
		if(track.vs.includes(tip))return [tip]
		if(through.length)return through
		if(!s.lineIds.includes(track.line))return []
		const next=sites(es.filter(e=>e.a===tip||e.b===tip))
		return sites(shared).filter(v=>next.includes(v))
	}
	const candidates=[]
	for(const line of root.lineIds){
		if(blocked.has(line)||rows.has(line))continue
		const track=evidence(ctx,line,im)
		if(!track)continue
		const members=ss.filter(s=>ports(track,s,true).length)
		if(members.length<2||members.length===ss.length)continue
		const vertices=contacts(members.map(s=>ports(track,s,true)))
		if(!vertices||ss.some(s=>!members.includes(s)&&ports(track,s,false).length))continue
		if(r.stems.some(s=>!ss.includes(s)&&track.es.some(e=>e.lineIds.some(i=>s.lineIds.includes(i)))))continue
		candidates.push({line,stems:members.map(s=>s.id),vertices,masses:track.ms})
	}
	const covers=partitions(candidates,ss.map(s=>s.id))
	if(covers.length!==1)return
	const [parts]=covers
	const primary=parts.map(t=>t.line)
	if(!parts.every(t=>t.masses.length)||unique(parts.flatMap(t=>t.masses)).length!==parts.flatMap(t=>t.masses).length)return
	for(const part of parts){
		const need=ss.filter(s=>part.stems.includes(s.id)&&s.beamCount===2)
		if(!need.length)continue
		if(need.length<2)return
		const options=[]
		for(const line of unique(need.flatMap(s=>shafts.get(s).es.flatMap(e=>e.lineIds)))){
			if(primary.includes(line)||blocked.has(line)||r.stems.some(s=>s.lineIds.includes(line)))continue
			if(rows.has(line)&&!rows.get(line).startsWith(ss[0].staff+'/'))continue
			const track=evidence(ctx,line,im)
			if(!track||ss.some(s=>!need.includes(s)&&ports(track,s,false).length))continue
			if(r.stems.some(s=>!ss.includes(s)&&track.es.some(e=>e.lineIds.some(i=>s.lineIds.includes(i)))))continue
			const vertices=contacts(need.map(s=>ports(track,s,false)))
			if(vertices)options.push({line,vertices,stems:need.map(s=>s.id),masses:track.ms})
		}
		if(options.length!==1)return
		part.secondary=options[0]
	}
	return {beam:root.id,prior:bars.map(b=>b.id),parts}
}
function cuts(ctx,im){
	const groups=ctx.r.beamGroups
	return groups.filter(a=>!groups.some(b=>a!==b&&a.some(i=>b.includes(i))))
		.map(group=>proposal(ctx,group,im)).filter(Boolean)
}
module.exports={cuts,evidence,partitions}
