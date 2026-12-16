'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const ids=es=>sorted(es.map(e=>e.id))
const key=p=>p.map(Math.round).join()

// A contact can lie inside an edge. Retain the whole edge, including
// the part beyond the contact. No original pixel is moved.
function route(g,s,shaft){
	const vs=sorted(shaft.flatMap(ends))
	const at=p=>vs.filter(v=>g.nodes[v].x===p[0]&&g.nodes[v].y===p[1])
	const first=at(s.headPoint),last=at(s.freePoint)
	if(last.length!==1)return
	const arcs=shaft.map(e=>({ends:ends(e),e}))
	if(!first.length){
		const contacts=shaft.filter(e=>e.points.some(p=>key(p)===key(s.headPoint)))
		if(contacts.length!==1)return
		const paths=ends(contacts[0]).map(v=>singlePath(arcs,v,last[0])).filter(t=>t?.route[0].e===contacts[0])
		if(paths.length===1)return paths[0]
	}
	if(first.length===1)return singlePath(arcs,first[0],last[0])
}
function candidates(ctx,im){
	const {g,r,rows,free,edges}=ctx,{incident,valid,ink,strokes}=evidence(ctx,im)
	const out=[]
	for(const s of r.stems){
		if(!s.beams.length||s.heads.length!==1||s.lineIds.length!==1||!s.headPoint||!s.freePoint)continue
		if(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===s.heads[0]).length!==1)continue
		const paths=[edges.get(s.lineId),ink(s.lineId)].map(es=>route(g,s,es)).filter(Boolean)
		if(!paths.length||paths.some(t=>t.vertices.join()!==paths[0].vertices.join()))continue
		const [path]=paths,shaft=path.route.map(t=>t.e)
		if(!valid(shaft))continue
		for(const root of path.vertices.slice(1,-1)){
			const sides=incident[root].filter(e=>!shaft.includes(e))
			for(const arm of sides){
				if(!arm.lineIds.includes(s.lineId))continue
				const mid=other(arm,root)
				if(path.vertices.includes(mid)||g.nodes[mid].masses.length)continue
				for(const line of arm.lineIds.filter(free)){
					const es=ink(line)
					const prefix=[],entry=es.includes(arm)?root:mid
					if(entry===mid){
						// Two routes from the shaft meet again at the start of the row branch.
						const steps=incident[mid].filter(e=>es.includes(e))
						if(steps.length!==1)continue
						const join=other(steps[0],mid)
						const back=sides.filter(e=>other(e,root)===join&&e.lineIds.includes(line)&&e.lineIds.includes(s.lineId))
						if(back.length!==1||!valid([arm,steps[0],...back]))continue
						prefix.push(arm,...back,steps[0])
					}
					const start=prefix.length?other(prefix.at(-1),entry):root
					const body=es.filter(e=>!prefix.includes(e))
					const first=body.filter(e=>ends(e).includes(start))
					if(body.length!==2||first.length!==1||!prefix.length&&first[0]!==arm)continue
					const fork=other(first[0],start),tail=body.find(e=>e!==first[0])
					if(!ends(tail).includes(fork)||tail.lineIds.some(i=>rows.has(i)))continue
					const tip=other(tail,fork)
					if(incident[tip].length!==1||g.nodes[tip].masses.length)continue
					const left=sides.filter(e=>e!==arm&&!prefix.includes(e)),right=incident[fork].filter(e=>!es.includes(e))
					const labels=e=>e.lineIds.map(i=>rows.get(i)).filter(row=>row?.startsWith(s.staff+'/'))
					const rails=[...new Set(left.flatMap(labels).filter(row=>right.some(t=>labels(t).includes(row))))]
					if(rails.length!==1)continue
					const [rail]=rails
					const branches=[...left,...right].filter(e=>labels(e).includes(rail))
					if(branches.length!==2||!valid(es)||branches.some(e=>!valid([e])))continue
					const tracks=ids([...prefix,...es])
					const records=strokes.filter(t=>t.edges.some(i=>tracks.includes(i)))
					if(!records.some(t=>t.edges.includes(tail.id))||records.some(t=>t.class||t.touches.heads.length))continue
					if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>tracks.includes(i))))continue
					out.push({stem:s.id,root,tip,line,row:rail,body:tracks,records:sorted(records.map(t=>t.id)),branches:ids(branches),shaft:ids(shaft)})
				}
			}
		}
	}
	return out.sort((a,b)=>a.stem-b.stem||a.root-b.root)
}
// An isolated leaf also occurs on beams. Require independent branches
// at distinct rows within one connected beam group.
function hooks(ctx,im){
	const {r}=ctx,all=candidates(ctx,im),out=[]
	for(const b of r.beams){
		const parts=all.filter(t=>b.stems.includes(t.stem)&&r.links.beamStem.some(l=>l.stemId===t.stem&&l.beamId===b.id))
		if(parts.length<2||new Set(parts.map(t=>t.row)).size!==parts.length)continue
		if(new Set(parts.map(t=>t.row.split('/')[0])).size!==1)continue
		if(parts.some(t=>parts.some(q=>q!==t&&(q.root===t.root||q.line===t.line||
			q.records.some(i=>t.records.includes(i))||q.body.some(i=>t.body.includes(i))))))continue
		out.push({beam:b.id,parts,records:sorted(parts.flatMap(t=>t.records))})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.parts.some(t=>q.parts.includes(t)))).sort((a,b)=>a.beam-b.beam)
}
module.exports={hooks}
