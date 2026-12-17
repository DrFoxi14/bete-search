'use strict'
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a===v?e.b:e.a
function candidates({relations:r,res},im){
	const g=res.graph,at=g.nodes.map(()=>[]),lines=new Map(),items=new Map(),out=[]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	for(const u of r.unexplained)if(u.kind==='trăsătură'&&u.edges.length===1&&!used.has(u.id))items.set(u.edges[0],u.id)
	for(const e of g.edges){
		at[e.a].push(e)
		at[e.b].push(e)
		for(const id of e.lineIds){
			if(!lines.has(id))lines.set(id,[])
			lines.get(id).push(e)
		}
	}
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	for(const s of r.stems){
		if(!s.freePoint||!s.heads.length||s.beamCount&&!s.alternatives?.some(a=>a.beamCount===0&&a.source!=='steag'))continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip||tip.masses.length!==1)continue
		const shaft=only(at[tip.id])
		if(!shaft||!shaft.lineIds.some(id=>s.lineIds?.includes(id)))continue
		const root=other(shaft,tip.id),mass=g.masses[tip.masses[0]]
		if(!mass.nodes.includes(tip.id)||!pixels(mass).every(ink)||!shaft.points.every(ink))continue
		// The first arm leaves the shared mass. The other leaves the shaft
		// at a fork with an independently traced continuation towards the head.
		for(const node of mass.nodes.filter(i=>i!==tip.id))for(const outer of at[node]){
			const leaf=other(outer,node)
			if(at[leaf].length!==1||!items.has(outer.id)||!outer.points.every(ink))continue
			for(const arm of at[root]){
				if(arm===shaft||!items.has(arm.id))continue
				if(!g.nodes[root].through.some(pair=>pair.includes(shaft.id)&&!pair.includes(arm.id)))continue
				for(const line of arm.lineIds){
					if(s.lineIds.includes(line)||outer.lineIds.includes(line))continue
					const route=lines.get(line)
					if(route.some(e=>e===shaft||e===outer)||route.filter(e=>at[root].includes(e)).length!==1)continue
					let v=root,e=arm
					const path=[]
					while(e&&!path.includes(e)){
						path.push(e)
						v=other(e,v)
						e=only(at[v].filter(t=>t!==e&&t.lineIds.includes(line)))
					}
					if(path.length!==route.length||at[v].length!==1||v===leaf||!items.has(path.at(-1).id))continue
					if(!path.every(t=>t.points.every(ink)))continue
					out.push({stem:s.id,mass:mass.id,shaft:shaft.id,outer:outer.id,inner:path.map(t=>t.id),
						items:[...new Set([outer,arm,path.at(-1)].map(t=>items.get(t.id)))]})
				}
			}
		}
	}
	return out.filter(q=>!out.some(t=>t!==q&&(q.stem===t.stem||q.mass===t.mass||q.items.some(i=>t.items.includes(i)))))
}
module.exports={candidates}
