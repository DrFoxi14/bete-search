'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
function incidence({r,g,edges,free,rows,isolated},im){
	const out=[]
	for(const [line,es] of edges){
		if(!free(line)||!es.length)continue
		const lines=new Set(es.flatMap(e=>e.lineIds))
		if(r.stems.some(s=>!isolated.includes(s)&&es.some(e=>e.lineIds.includes(s.lineId)&&!e.lineIds.some(k=>rows.has(k)))))continue
		const stems=isolated.filter(s=>lines.has(s.lineId))
		if(stems.length<2||new Set(stems.map(s=>s.lineId)).size!==stems.length)continue
		if(!stems.every(s=>s.staff===stems[0].staff&&s.lineIds.length===1&&s.heads.length&&s.freePoint))continue
		const sites=new Set(es.flatMap(ends))
		const at=pt=>pt&&[...sites].some(i=>g.nodes[i].x===pt[0]&&g.nodes[i].y===pt[1])
		const chord=stems.every(s=>s.heads.length>1)
		const hooks=[]
		if(chord){
			if(r.stems.some(s=>!stems.includes(s)&&edges.get(s.lineId).some(e=>ends(e).some(v=>sites.has(v)))))continue
			if(stems.length===2){
				if(es.length!==2||!ends(es[0]).some(v=>ends(es[1]).includes(v)&&g.nodes[v].degree===2))continue
				for(const s of stems){
					const touches=es.filter(e=>e.lineIds.includes(s.lineId))
					if(touches.length!==1)continue
					const [e]=touches
					for(const b of edges.get(s.lineId)){
						if(b===e||!ends(b).some(v=>ends(e).includes(v))||!ends(b).some(v=>g.nodes[v].degree===1))continue
						for(const k of b.lineIds)if(free(k)&&edges.get(k).length===1)hooks.push({line:k,stem:s.id})
					}
				}
			}
		}else{
			if(!stems.every(s=>at(s.freePoint)&&!at(s.headPoint)))continue
			if([...sites].some(v=>g.nodes[v].degree===1&&g.nodes[v].masses.length))continue
			if(!stems.every(s=>es.some(e=>e.lineIds.includes(s.lineId)&&!e.lineIds.some(i=>rows.has(i)))))continue
			const cuts=stems.map(s=>new Set(edges.get(s.lineId).filter(e=>!e.lineIds.includes(line)).flatMap(e=>e.lineIds.filter(i=>rows.has(i)).map(i=>rows.get(i)))))
			if(![...cuts[0]].some(k=>k.startsWith(stems[0].staff+'/')&&cuts.every(set=>set.has(k))))continue
		}
		if(![line,...hooks.map(t=>t.line)].every(i=>supported(edges.get(i),g.nodes,im)))continue
		out.push({line,members:stems.map(s=>s.id),hooks,chord})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.members.some(i=>q.members.includes(i))))
}
module.exports={incidence}
