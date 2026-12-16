'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const unique=a=>[...new Set(a)]
// Parallel arcs have identical incidence. Keep both in the proof, with
// a separate witness outside the staff where that witness is unique.
function route(es,start,end,rows){
	const groups=new Map()
	for(const e of es){
		const key=ends(e).sort().join('/')
		groups.set(key,[...(groups.get(key)||[]),e])
	}
	const arcs=[...groups.values()].map(group=>({ends:ends(group[0]),group}))
	const path=singlePath(arcs,start,end)
	if(!path)return
	const track=[],alternatives=[]
	for(const {group} of path.route){
		const direct=group.filter(e=>!e.lineIds.some(i=>rows.has(i)))
		if(group.length>1&&direct.length!==1)return
		const e=direct[0]||group[0]
		track.push(e)
		alternatives.push(...group.filter(t=>t!==e))
	}
	return {track,alternatives,vs:path.vertices}
}
// Follow the row back from the terminal branch to its next junction.
// Subdivision vertices do not change the path or its incidence.
function* returns(g,incident,rows,staff,end){
	for(const tail of incident[end]){
		const w=tail.a+tail.b-end
		for(const row of tail.lineIds.filter(i=>rows.get(i)?.startsWith(staff+'/'))){
			for(const link of incident[w]){
				if(link===tail||!link.lineIds.includes(row))continue
				if(!g.nodes[w].through.some(p=>p.includes(link.id)&&!p.includes(tail.id)))continue
				const back=[tail,link],vs=[end,w]
				let v=link.a+link.b-w
				while(!vs.includes(v)&&incident[v].length===2){
					const next=incident[v].find(e=>e!==back.at(-1)&&e.lineIds.includes(row))
					if(!next)break
					back.push(next)
					vs.push(v)
					v=next.a+next.b-v
				}
				if(vs.includes(v)||incident[v].length===2)continue
				yield {tail,row,v,join:back.at(-1),suffix:vs.reverse(),es:back.reverse()}
			}
		}
	}
}
function rowEnds(ctx,im){
	const {g,r,rows,edges}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set([...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const U=s=>s.freePoint[0]*r.frame.d[0]+s.freePoint[1]*r.frame.d[1]
	const options=[]
	for(const b of r.beams){
		if(b.lineIds.length<2||r.signals.some(t=>t.beamId===b.id||t.beams?.includes(b.id)))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.heads.length!==1||s.beamCount!==2||s.beams.length!==1||s.beams[0]!==b.id))continue
		if(!r.beamGroups.some(a=>a.length===ss.length&&ss.every(s=>a.includes(s.id))))continue
		ss.sort((a,b)=>U(a)-U(b))
		if(ss.some((s,j)=>j&&U(s)===U(ss[j-1])))continue
		const staffs=r.staves.filter(t=>ss.every(s=>s.staff===t.id||r.signals.some(a=>a.kind==='portativ-ambiguu'&&a.stems.includes(s.id)&&a.staves.includes(t.id))))
		if(staffs.length!==1)continue
		const staff=staffs[0].id,conflicts=ss.filter(s=>s.staff!==staff).map(s=>s.id)
		const tips=ss.map(s=>{
			const vs=unique(s.lineIds.flatMap(i=>edges.get(i)).flatMap(ends))
			const hits=vs.filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1])
			return hits.length===1?hits[0]:undefined
		})
		if(tips.includes(undefined)||unique(tips).length!==tips.length)continue
		const lines=b.lineIds.filter(i=>!used.has(i)&&!rows.has(i)&&!r.beams.some(t=>t!==b&&t.lineIds.includes(i)))
		for(const main of lines){
			const path=route(ink(main),tips[0],tips.at(-1),rows)
			if(!path||tips.some((v,i)=>i&&path.vs.indexOf(v)<=path.vs.indexOf(tips[i-1])))continue
			for(const order of [ss,ss.slice().reverse()]){
				const gates=order===ss?tips:tips.slice().reverse(),end=gates.at(-1)
				for(const {tail,row,v,join,suffix,es} of returns(g,incident,rows,staff,end)){
					if(path.track.includes(tail)||!lines.some(i=>i!==main&&ink(i).includes(tail)))continue
					for(const second of lines){
						if(main===second||!join.lineIds.includes(second))continue
						const lane=route(ink(second),gates[0],v,rows)
						if(!lane||!g.nodes[v].through.some(p=>p.includes(join.id)&&p.includes(lane.track.at(-1).id)))continue
						const walk=[...lane.vs,...suffix],track=[...lane.track,...es]
						if(unique(walk).length!==walk.length||track.some(e=>path.track.includes(e)))continue
						if(walk.some(i=>path.vs.includes(i)&&!gates.includes(i)))continue
						const bridges=[],contacts=[]
						for(const tip of gates){
							if(walk.includes(tip)){contacts.push(tip);continue}
							const links=incident[tip].filter(e=>walk.includes(e.a+e.b-tip)&&!track.includes(e)&&!path.track.includes(e)&&
								e.lineIds.includes(main)&&e.lineIds.includes(second)&&lines.some(i=>i!==main&&i!==second&&ink(i).includes(e)))
							if(links.length!==1)break
							bridges.push(links[0])
							contacts.push(links[0].a+links[0].b-tip)
						}
						if(contacts.length!==gates.length||contacts.some((v,j)=>j&&walk.indexOf(v)<=walk.indexOf(contacts[j-1])))continue
						const alternatives=[...path.alternatives,...lane.alternatives]
						const all=[...path.track,...track,...bridges,...alternatives]
						if(all.some(e=>claimed.has(e.id))||!valid(all)||!valid(path.track)||!valid(track))continue
						const shared=b.lineIds.filter(i=>i!==main&&i!==second).sort((a,b)=>a-b)
						if(shared.some(i=>!ink(i).length||ink(i).some(e=>!all.includes(e))))continue
						const stems=order.map(s=>s.id)
						options.push({staff,conflicts,beam:b.id,stems,members:[stems,stems],lines:[[main],[second]],
							tracks:[ids(path.track),ids(track)],bridges:ids(bridges),internal:ids(alternatives),shared,
							rowProof:[],row,rowPath:es.map(e=>e.id),entry:v,contacts,sharedRows:[{stem:stems.at(-1),line:second,edge:tail.id}]})
					}
				}
			}
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.beam===c.beam||t.tracks.flat().some(i=>c.tracks.flat().includes(i)))))
}
module.exports={rowEnds}
