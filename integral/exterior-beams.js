'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function connects(es,v,w){
	const seen=new Set([v])
	for(const u of seen)for(const e of es)if(ends(e).includes(u))seen.add(other(e,u))
	return seen.has(w)
}
const other=(e,v)=>e.a===v?e.b:e.a

// Between a terminal junction and the staff, the shaft traverses
// the outer row and then the adjacent row. Both stems must enter
// through the same side of the same staff.
function exterior(ctx,im){
	const {g,r,edges,free,rows}=ctx
	const {valid,ink,incident}=evidence(ctx,im)
	const at=(i,p)=>p&&g.nodes[i].x===p[0]&&g.nodes[i].y===p[1]
	const ports=new Map()
	function hook(v,p,route,lines){
		const candidates=[]
		for(const e of incident[v]){
			if(route.includes(e)||p.route.includes(e))continue
			const w=other(e,v)
			if(w===v||g.nodes[w].masses.length)continue
			const rest=incident[w].filter(q=>q!==e)
			const row=i=>rows.get(i)===p.s.staff+'/'+p.side
			const shared=rest.filter(q=>ends(q).includes(v)&&q.lineIds.some(row))
			const fork=rest.length>1&&rest.every(q=>incident[other(q,w)].length===1&&!g.nodes[other(q,w)].masses.length)
			const loop=shared.length===1&&rest.length===2&&rest.every(q=>q.lineIds.some(row))&&
				incident[v].some(q=>!ends(q).includes(w)&&q.lineIds.some(row))
			if(!fork&&!loop)continue
			const support=fork?[e,...rest]:[e]
			if(!valid(support)||loop&&!valid([...rest,e]))continue
			const carriers=e.lineIds.filter(i=>free(i)&&!lines.includes(i)&&ink(i).length===support.length&&support.every(q=>ink(i).includes(q)))
			if(carriers.length!==1)continue
			const ids=sorted(support.map(q=>q.id))
			if(r.symbols.some(t=>t.edges?.some(i=>ids.includes(i))))continue
			const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>ids.includes(i)))
			if(!ids.every(i=>records.some(u=>u.edges.includes(i)))||
				records.some(u=>u.class||r.signals.some(t=>t.items?.some(m=>m.kind===u.kind&&m.id===u.id))))continue
			candidates.push({stem:p.s.id,line:carriers[0],edges:ids,form:fork?'fork':'row',rowEdges:loop?sorted(rest.map(q=>q.id)):[]})
		}
		if(candidates.length===1)return candidates[0]
	}
	for(const s of r.stems){
		if(!s.heads.length||s.beams.length>1)continue
		const staff=r.staves.find(t=>t.id===s.staff)
		if(!staff)continue
		const shaft=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
		const vertices=sorted(shaft.flatMap(ends))
		const anchors=vertices.filter(v=>at(v,s.headPoint)||at(v,s.freePoint))
		for(const v of vertices){
			if(incident[v].length<3)continue
			for(const a of anchors){
				if(v===a)continue
				const path=singlePath(shaft.map(e=>({ends:ends(e),e})),v,a)
				if(!path||path.vertices.slice(1).some(i=>at(i,s.freePoint)&&i!==a&&at(a,s.headPoint)))continue
				const along=new Set(path.route.map(t=>t.e))
				const row=(i,k)=>incident[i].some(e=>!along.has(e)&&e.lineIds.some(j=>rows.get(j)===s.staff+'/'+k))
				for(const side of [0,staff.rows.length-1]){
					const step=side===0?1:-1
					const first=path.vertices.findIndex(i=>row(i,side))
					const second=path.vertices.findIndex(i=>row(i,side+step))
					if(first<0||second<=first||path.vertices.slice(0,first).some(i=>incident[i].some(e=>e.lineIds.some(j=>rows.has(j)))))continue
					const route=path.route.slice(0,second).map(q=>q.e)
					if(!s.lineIds.some(i=>ink(i).includes(route[0]))||!valid(route))continue
					if(!ports.has(v))ports.set(v,[])
					if(!ports.get(v).some(p=>p.s===s&&p.side===side))ports.get(v).push({s,side,route,rows:[path.vertices[first],path.vertices[second]]})
				}
			}
		}
	}
	const out=[]
	for(const [v,ps] of ports){
		if(ps.length!==1)continue
		const [p]=ps
		for(const start of incident[v]){
			if(p.route.includes(start))continue
			const route=[start],seen=new Set([v])
			let w=other(start,v)
			while(incident[w].length===2&&!seen.has(w)){
				seen.add(w)
				const next=incident[w].find(e=>e!==route.at(-1))
				if(!next)break
				route.push(next)
				w=other(next,w)
			}
			if(w<=v||ports.get(w)?.length!==1)continue
			const [q]=ports.get(w)
			if(p.s===q.s||p.side!==q.side||p.s.staff!==q.s.staff||route.some(e=>q.route.includes(e)))continue
			if(route.some(e=>e.lineIds.some(i=>rows.has(i)))||!valid(route))continue
			const ss=[p.s,q.s],members=sorted(ss.map(s=>s.id))
			const bars=r.beams.filter(b=>b.stems.some(i=>members.includes(i)))
			if(bars.length>1||bars.some(b=>b.stems.length!==2||!members.every(i=>b.stems.includes(i))))continue
			if(bars.some(b=>b.lineIds.some(i=>ink(i).some(e=>route.includes(e)))))continue
			if(bars.some(b=>connects(b.lineIds.flatMap(ink),v,w)))continue
			if(ss.some(s=>s.beams.length!==bars.length||bars.some(b=>!s.beams.includes(b.id))))continue
			const groups=r.beamGroups.filter(a=>a.some(i=>members.includes(i)))
			if(groups.length!==bars.length||groups.some(a=>a.length!==2||!members.every(i=>a.includes(i))))continue
			const claimed=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>route.some(e=>e.id===i)))
			if(claimed.some(u=>u.class||r.signals.some(t=>t.items?.some(m=>m.kind===u.kind&&m.id===u.id))))continue
			if(r.symbols.some(t=>t.edges?.some(i=>route.some(e=>e.id===i))))continue
			const lines=sorted(route.flatMap(e=>e.lineIds)).filter(i=>free(i)&&ink(i).length&&ink(i).every(e=>route.includes(e)))
			if(!lines.length)continue
			const covered=new Set(lines.flatMap(ink))
			if(route.some((e,k)=>!covered.has(e)&&!((k===0||k===route.length-1)&&e.lineIds.some(i=>[p,q].some(t=>t.route[0].lineIds.includes(i))))))continue
			const heads=r.heads.filter(h=>ss.some(s=>s.heads.includes(h.id)))
			const hooks=[hook(v,p,route,lines),hook(w,q,route,lines)].filter(Boolean)
			if(new Set(hooks.map(h=>h.line)).size!==hooks.length)continue
			out.push({members,hooks,tips:[v,w],side:p.side,lines,route:route.map(e=>e.id),shafts:[p,q].map(t=>({stem:t.s.id,rows:t.rows,edges:t.route.map(e=>e.id)})),prior:bars[0]?.id??null,hollow:sorted(heads.filter(h=>h.hollow).map(h=>h.id))})
		}
	}
	return out.filter(t=>!out.some(q=>q!==t&&(t.members.some(i=>q.members.includes(i))||t.lines.some(i=>q.lines.includes(i))))).sort((a,b)=>a.tips[0]-b.tips[0])
}
module.exports={exterior}
