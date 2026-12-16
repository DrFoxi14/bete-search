'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)
const key=p=>p.map(Math.round).join()
function lenses(ctx,im){
	const {g,r,rows,free,raw,isolated}=ctx
	const {ink,valid,incident,byId,strokes}=evidence(ctx,im)
	const taken=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const open=strokes.filter(t=>!t.class&&!t.edges.some(i=>taken.has(i)))
	const available=new Set(open.flatMap(t=>t.edges))
	const between=(a,b)=>incident[a].filter(e=>other(e,a)===b)
	const through=(v,a,b)=>g.nodes[v].through?.some(p=>p.includes(a.id)&&p.includes(b.id))
	const at=(v,x,y)=>g.nodes[v].x===x&&g.nodes[v].y===y
	const output=[]
	// Two distinct paths through the same two junctions. Their continuations
	// at either end must be paired explicitly in the ink graph.
	const rails=[]
	for(const t of open){
		const es=t.edges.map(i=>byId.get(i)),vs=chain(es)
		if(!vs||vs.length!==4||!valid(es))continue
		if(vs[1]>vs[2])vs.reverse()
		const [a,b,c,d]=vs
		const [left,mid,right]=vs.slice(1).map((v,i)=>es.find(e=>ends(e).includes(v)&&ends(e).includes(vs[i])))
		if(!through(b,left,mid)||!through(c,mid,right))continue
		const lines=mid.lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e)))
		if(lines.length===1)rails.push({a,b,c,d,line:lines[0],edges:ids(es)})
	}
	function stem(v){
		const ss=isolated.filter(s=>at(v,s.x1,s.y1)||at(v,s.x2,s.y2))
		if(ss.length!==1)return
		const [s]=ss
		if(r.links.beamStem.some(t=>t.stemId===s.id))return
		const es=[...new Set(s.lineIds.flatMap(ink))],vs=chain(es)
		if(!vs||es.some(e=>taken.has(e.id))||!valid(es))return
		if(vs[0]!==v)vs.reverse()
		if(vs[0]!==v)return
		return {s,vs,es}
	}
	function mass(t){
		const v=t.vs.at(-1),m=g.nodes[v].masses
		if(m.length!==1||t.s.heads.length||incident[v].length!==1)return
		const [id]=m,region=g.masses[id]
		if(r.symbols.some(s=>s.masses?.includes(id))||r.heads.some(h=>h.x===region.x&&h.y===region.y))return
		if(!r.unexplained.some(a=>a.kind==='masă'&&a.id===id&&!a.class&&a.touches.stems.length===1&&a.touches.stems[0]===t.s.id))return
		if(r.signals.some(a=>a.items?.some(i=>i.kind==='masă'&&i.id===id)||a.masses?.includes(id)))return
		if(!valid(region.runs.map(([y,x,z])=>({a:v,b:v,points:[[x,y],[z,y]]}))))return
		return id
	}
	function shaft(v){
		const arms=incident[v].filter(e=>!rails.some(b=>b.edges.includes(e.id)))
		if(arms.length!==1)return
		const ts=open.filter(t=>t.edges.includes(arms[0].id))
		if(ts.length!==1)return
		const es=ts[0].edges.map(i=>byId.get(i)),vs=chain(es)
		if(!vs||vs.length<4||!valid(es)||vs.some(i=>g.nodes[i].masses.length))return
		if(vs[0]!==v)vs.reverse()
		if(vs[0]!==v||incident[vs.at(-1)].length!==1)return
		const tip=vs.at(-1),terminal=incident[tip][0]
		const lines=arms[0].lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e)))
		if(lines.length!==1)return
		const [line]=lines
		const head=terminal.lineIds.filter(i=>i!==line&&free(i)&&ink(i).includes(terminal)&&!ink(i).includes(arms[0]))
		if(head.length!==1||r.heads.some(h=>h.lineId===head[0]||at(tip,h.x,h.y)))return
		const pts=raw.get(line).points
		const visits=e=>{
			const set=new Set(e.points.map(key))
			return pts.flatMap((p,i)=>set.has(key(p))?[i]:[])
		}
		const first=visits(terminal),last=visits(arms[0])
		if(!first.length||!last.length||first.at(-1)>=last[0]&&last.at(-1)>=first[0])return
		const segment=[pts[0],pts.at(-1)]
		if(first[0]>last[0])segment.reverse()
		return {vs,es,line,head:head[0],tip,segment}
	}
	for(const top of rails)for(const bottom of rails){
		if(top.b!==bottom.b||top.c!==bottom.c||top.line===bottom.line)continue
		if(new Set([top.a,bottom.a,top.b,top.c,top.d,bottom.d]).size!==6)continue
		if(incident[top.b].length!==5||incident[top.c].length!==5)continue
		for(const flip of [false,true]){
			const [a,b,c,d]=flip?[top.d,top.c,top.b,top.a]:[top.a,top.b,top.c,top.d]
			const [l,z]=flip?[bottom.d,bottom.a]:[bottom.a,bottom.d]
			const left=stem(a),middle=shaft(b),anchor=stem(c)
			if(!left||!middle||!anchor||anchor.s.heads.length!==1)continue
			const link=between(a,l),join=between(d,z)
			if(!link.length||!join.length)continue
			const exits=[...new Set(incident[z].filter(e=>available.has(e.id)).map(e=>other(e,z)))].filter(i=>i!==d&&i!==c&&stem(i))
			if(exits.length!==1)continue
			const right=stem(exits[0]),tail=between(z,exits[0])
			const bridges=[...link,...join,...tail]
			const network=[...bridges,...[...top.edges,...bottom.edges].map(i=>byId.get(i)),...left.es,...middle.es,...anchor.es,...right.es]
			if(!bridges.every(e=>available.has(e.id))||!valid(network))continue
			const staff=anchor.s.staff
			if(left.s.staff!==staff||right.s.staff!==staff)continue
			const masses=[mass(left),mass(right)]
			if(masses.includes(undefined)||masses[0]===masses[1])continue
			const lanes=[left,middle,anchor,right]
			// A complete staff row passes through all four shafts, in beam order.
			const runs=[]
			for(const row of r.staves.find(t=>t.id===staff).rows){
				const on=e=>e.lineIds.some(i=>row.lineIds.includes(i)&&rows.has(i))
				const contacts=lanes.map(t=>t.vs.filter(i=>incident[i].some(e=>on(e)&&!t.es.includes(e))))
				if(contacts.some(a=>a.length!==1))continue
				const sites=contacts.flat()
				const links=sites.slice(1).map((v,i)=>between(sites[i],v).filter(on))
				if(links.some(a=>a.length!==1)||!valid(links.flat()))continue
				if(!sites.every((v,i)=>{
					const t=lanes[i],across=incident[v].filter(e=>t.es.includes(e)),along=incident[v].filter(e=>!t.es.includes(e)&&on(e))
					return across.length===2&&along.length===2&&through(v,...across)&&through(v,...along)
				}))continue
				runs.push(ids(links.flat()))
			}
			if(!runs.length)continue
			output.push({staff,network:ids(network),bars:[top,bottom],bridges:ids(bridges),runs,masses,peers:[left.s.id,anchor.s.id,right.s.id],
				shaft:ids(middle.es),segment:middle.segment,line:middle.line,head:middle.head,tip:middle.tip,ends:[a,c,exits[0]]})
		}
	}
	return output.filter(c=>!output.some(t=>t!==c&&(t.peers.some(i=>c.peers.includes(i))||t.line===c.line||t.network.some(i=>c.network.includes(i)))))
}
module.exports={lenses}
