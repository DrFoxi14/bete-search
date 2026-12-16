'use strict'
const {evidence}=require('./beam-lanes')
const one=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const on=(e,s)=>e.lineIds.some(i=>s.lineIds.includes(i))
function splices(ctx,im,shared=false){
	const {g,r,edges}=ctx,{incident,valid}=evidence(ctx,im)
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const vertex=([x,y])=>one(g.nodes.filter(n=>n.x===x&&n.y===y))?.id
	const options=[]
	const tips=r.stems.filter(s=>s.headPoint&&s.freePoint)
	const tails=tips.filter(s=>!s.heads.length&&(shared||s.beams.length)&&!r.links.headStem.some(l=>l.stemId===s.id))
	for(const a of tips){
		if(!a.heads.length||(!shared&&(a.beams.length||r.beamGroups.some(q=>q.includes(a.id)))))continue
		if(a.heads.some(i=>{
			const h=r.heads.find(t=>t.id===i)
			return !h||one(h.stems)!==a.id||one(r.links.headStem.filter(l=>l.headId===i))?.stemId!==a.id
		}))continue
		const es=distinct(a.lineIds.flatMap(i=>edges.get(i)||[]))
		for(const b of tails){
			if(a.staff!==b.staff||!es.some(e=>on(e,b)))continue
			const start=vertex(a.freePoint),finish=vertex(b.headPoint)
			if(start==null||finish==null||start===finish)continue
			const paths=[]
			for(const first of incident[start]){
				const path=[],seen=new Set()
				let v=start,e=first
				while(e&&!seen.has(v)&&incident[v].length===2&&!g.nodes[v].masses.length){
					seen.add(v)
					if(v===finish){
						const prev=one(incident[start].filter(t=>t!==first))
						const witness=[prev,...path,e]
						if(prev&&on(prev,a)&&on(e,b)&&!witness.some(t=>taken.has(t.id))&&valid(witness))
							paths.push({joint:path.map(t=>t.id),edges:witness.map(t=>t.id)})
						break
					}
					if(!on(e,a)||!on(e,b))break
					path.push(e)
					v=e.a===v?e.b:e.a
					e=one(incident[v].filter(t=>t!==e))
				}
			}
			const proof=one(paths)
			if(!proof)continue
			const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>proof.joint.includes(i)))
			if(records.some(t=>(t.class&&t.class!=='pinten')||t.edges.some(i=>!proof.joint.includes(i))))continue
			if(r.signals.some(t=>t.items?.some(i=>i.kind==='trăsătură'&&records.some(u=>u.id===i.id))))continue
			const group=one(r.beamGroups.filter(q=>q.includes(b.id)))
			if(!shared&&!group)continue
			if(shared){
				if(b.beams.length){
					if(!group?.includes(a.id)||!a.beams.length||!a.beams.every(i=>b.beams.includes(i)))continue
				}else{
					if(a.beams.length||r.beamGroups.some(q=>q.includes(a.id)||q.includes(b.id)))continue
					if(!r.signals.some(t=>t.kind==='punte-deschisă'&&t.stems.includes(a.id)&&t.stems.includes(b.id)))continue
				}
			}
			options.push({headSide:a.id,beamSide:b.id,...proof,records:records.map(t=>t.id).sort((a,b)=>a-b)})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.headSide===c.headSide||t.beamSide===c.beamSide||t.edges.some(i=>c.edges.includes(i))))).sort((a,b)=>a.headSide-b.headSide)
}
module.exports={splices}
