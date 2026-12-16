'use strict'
const {evidence,chain}=require('./beam-lanes')
const {ring}=require('./chord-rings')
const one=a=>a.length===1?a[0]:undefined
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// A detached rim and a free shaft may border the same white face.
// Keep both ends explicit. No edge is drawn across the face.
function gapRims(ctx,im){
	const {g,r,rows,isolated,free}=ctx,{byId,incident,ink,valid,strokes}=evidence(ctx,im)
	const at=p=>p&&one(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const loose=e=>!claimed.has(e.id)&&!e.lineIds.some(i=>rows.has(i)&&ink(i).includes(e))
	const terminal=(e,v)=>incident[other(e,v)].length===1&&!g.nodes[other(e,v)].masses.length
	const clean=u=>!u.class&&!u.touches.stems.length&&!u.touches.heads.length&&!u.touches.beams.length&&!u.touches.barlines.length
	const results=[]
	for(const s of isolated){
		const h=r.heads.find(t=>t.id===one(s.heads))
		if(!h||one(h.stems)!==s.id||s.staff!==h.staff||s.lineIds.length!==1)continue
		const u=at(s.headPoint),v=at(s.freePoint)
		if(!u||!v||u===v||u.masses.length!==1||v.masses.length)continue
		const m=g.masses[u.masses[0]]
		if(one(r.heads.filter(t=>m.runs.some(([y,a,b])=>Math.round(t.y)===y&&a<=Math.round(t.x)&&Math.round(t.x)<=b)))!==h)continue
		if(r.stems.some(t=>t!==s&&[t.headPoint,t.freePoint].some(p=>at(p)?.masses.includes(m.id))))continue
		const fill=one(r.signals.filter(t=>t.kind==='umplere-ambiguă'&&t.heads?.includes(h.id)&&t.stems?.includes(s.id)))
		if(!fill)continue
		const f=one(g.faces.filter(t=>fill.faces?.includes(t.id)&&ring(g,m.id,t,im)))
		if(!f)continue
		const rim=f.boundary.edges.map(i=>byId.get(i))
		const arc=one(rim.filter(e=>ends(e).includes(u.id)&&ends(e).includes(v.id)))
		const leaf=one(incident[v.id].filter(e=>terminal(e,v.id)&&ink(s.lineId).includes(e)))
		if(!arc||!ink(s.lineId).includes(arc)||!leaf||![...rim,leaf].every(loose))continue
		const runs=m.runs.map(([y,x,z])=>({a:u.id,b:v.id,points:[[x,y],[z,y]]}))
		if(!valid([...rim,leaf,...runs]))continue
		for(const face of g.faces.filter(t=>t.boundary.edges.includes(leaf.id)&&t.boundary.masses.includes(m.id))){
			const boundary=new Set(face.boundary.edges)
			for(const t of strokes){
				if(!clean(t)||one(t.staves)!==h.staff||t.lineIds.length!==1||!free(t.lineIds[0]))continue
				const shaft=t.edges.map(i=>byId.get(i)),path=chain(shaft)
				if(!path||!shaft.every(e=>loose(e)&&ink(t.lineIds[0]).includes(e)))continue
				const row=i=>one([...new Set(incident[i].flatMap(e=>e.lineIds.filter(k=>rows.has(k)&&ink(k).includes(e)).map(k=>rows.get(k))))])
				const order=path.map(row)
				if(order.some(k=>!k?.startsWith(h.staff+'/'))||new Set(order).size!==order.length)continue
				const levels=order.map(k=>Number(k.split('/')[1]))
				const step=Math.sign(levels.at(-1)-levels[0])
				if(!levels.slice(1).every((a,i)=>a===levels[i]+step))continue
				for(const joint of [path[0],path.at(-1)]){
					const tip=one(incident[joint].filter(e=>terminal(e,joint)&&boundary.has(e.id)))
					if(!tip||!boundary.has(shaft.find(e=>ends(e).includes(joint)).id))continue
					const end=one(strokes.filter(z=>z!==t&&clean(z)&&one(z.edges)===tip.id))
					if(!end||claimed.has(tip.id)||!valid([...shaft,tip]))continue
					const far=joint===path[0]?path.at(-1):path[0]
					results.push({stem:s.id,head:h.id,mass:m.id,face:face.id,ring:f.id,rim:rim.map(e=>e.id).sort((a,b)=>a-b),
						leaf:leaf.id,tip:tip.id,near:other(tip,joint),far,line:t.lineIds[0],items:[t.id,end.id],
						shaft:shaft.map(e=>e.id).sort((a,b)=>a-b)})
				}
			}
		}
	}
	return results.filter(c=>!results.some(t=>t!==c&&(t.stem===c.stem||t.items.some(i=>c.items.includes(i))))).sort((a,b)=>a.head-b.head)
}
module.exports={gapRims}
