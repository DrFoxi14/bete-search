'use strict'
const {evidence}=require('./beam-lanes')
const {cycle}=require('./accidental-cycle')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const one=a=>a.length===1?a[0]:undefined

// Each side emerging from the common mass belongs to a different
// primitive. Both primitives must also leave the circuit at both ends.
function crossings(ctx,im){
	const {g,r,rows,isolated}=ctx,{byId,incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const occupied=new Set(r.symbols.flatMap(s=>s.masses||[]))
	const strokes=new Map(r.unexplained.filter(t=>t.kind==='trăsătură').map(t=>[t.id,t]))
	for(const t of r.signals)for(const u of t.items||[]){
		if(u.kind==='masă')occupied.add(u.id)
		if(u.kind==='trăsătură')for(const i of strokes.get(u.id)?.edges||[])claimed.add(i)
	}
	const row=e=>e.lineIds.some(i=>rows.has(i)&&ink(i).includes(e))
	const options=[]
	for(const f of g.faces){
		const m=g.masses[one(f.boundary.masses)]
		if(!m||occupied.has(m.id))continue
		const h=one(r.heads.filter(t=>t.x===m.x&&t.y===m.y))
		if(!h||r.links.accidentalHead.some(t=>t.head===h.id)||r.unexplained.some(t=>t.ledgerHeads?.includes(h.id)))continue
		const s=isolated.find(t=>t.id===one(h.stems))
		if(!s||one(s.heads)!==h.id||s.staff!==h.staff||s.lineIds.length!==1)continue
		if(r.signals.some(t=>(t.stems?.includes(s.id)||t.heads?.includes(h.id))&&
			(!['umplere-ambiguă','tije-pe-aceeași-parte'].includes(t.kind)||t.heads?.some(i=>i!==h.id)||t.stems?.some(i=>i!==s.id))))continue
		const key=i=>m.nodes.includes(i)?-1:i
		const contracted=e=>({a:key(e.a),b:key(e.b),e})
		const core=cycle(f.boundary.edges.map(i=>contracted(byId.get(i))).filter(t=>t.a!==t.b))
		if(!core)continue
		const sites=unique(core.rim.flatMap(ends))
		if(!sites.includes(-1)||sites.some(i=>core.rim.filter(t=>ends(t).includes(i)).length!==2))continue
		const rim=core.rim.map(t=>t.e)
		const sides=rim.filter(e=>ends(contracted(e)).includes(-1))
		if(sides.length!==2||new Set(sides.flatMap(ends).filter(i=>key(i)===-1)).size!==2)continue
		if(sites.some(i=>i!==-1&&g.nodes[i].masses.length))continue
		const paths=sides.map(e=>{
			const v=ends(e).find(i=>key(i)!==-1)
			return e.lineIds.filter(i=>!rows.has(i)&&(i===s.lineId||ctx.free(i))&&ink(i).includes(e)).map(line=>{
				const arms=nodes=>unique(nodes.flatMap(i=>incident[i])).filter(a=>!row(a)&&ink(line).includes(a)&&
					ends(contracted(a)).some(w=>!sites.includes(w)))
				return {line,entry:arms(m.nodes),exit:arms([v])}
			}).filter(t=>t.entry.length&&t.exit.length)
		})
		const pair=one(paths[0].flatMap(a=>paths[1].filter(b=>b.line!==a.line&&[a.line,b.line].includes(s.lineId)).map(b=>[a,b])))
		if(!pair)continue
		const arms=pair.flatMap(t=>[...t.entry,...t.exit])
		const internal=g.edges.filter(e=>m.nodes.includes(e.a)&&m.nodes.includes(e.b))
		const all=[...rim,...arms,...internal]
		if(unique(all).length!==all.length||all.some(e=>claimed.has(e.id)))continue
		const runs=m.runs.map(([y,x,z])=>({a:m.nodes[0],b:m.nodes[0],points:[[x,y],[z,y]]}))
		if(!valid([...all,...runs]))continue
		options.push({heads:[h.id],stems:[s.id],staff:s.staff,face:f.id,masses:[m.id],rim:ids(rim),arms:ids(arms),internal:ids(internal),
			paths:pair.map(t=>({line:t.line,entry:ids(t.entry),exit:ids(t.exit)})).sort((a,b)=>a.line-b.line)})
	}
	return options.filter(c=>!options.some(t=>c!==t&&(c.heads[0]===t.heads[0]||
		[...t.rim,...t.arms].some(i=>c.rim.includes(i)||c.arms.includes(i))))).sort((a,b)=>a.face-b.face)
}
module.exports={crossings}
