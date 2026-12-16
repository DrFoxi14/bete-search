'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {beamPath}=require('./pen-beam-path')
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),out=[]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const claimed=new Set([...r.beams,...r.stems].flatMap(t=>t.lineIds))
	const busy=new Set([...(r.openFlagRuns||[]),...(r.detachedRuns||[])].flatMap(t=>t.stems))
	for(const t of r.signals){
		if(t.kind!=='punte-deschisă'||t.stems.length!==2)continue
		const ss=t.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s?.freePoint||!s.heads.length||s.beams.length||s.beamCount||busy.has(s.id)))continue
		const tips=ss.map(s=>g.nodes.find(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(tips.some(n=>!n)||tips[0]===tips[1])continue
		for(const start of tips){
			const end=tips.find(n=>n!==start)
			for(const a of at.get(start.id)||[]){
				const row=edges.get(a.id)
				if(row.length!==1||!rows.has(row[0]))continue
				const u=a.a+a.b-start.id
				for(const b of at.get(u)||[]){
					if(!edges.get(b.id).includes(row[0]))continue
					const v=b.a+b.b-u
					if(new Set([start.id,u,v,end.id]).size!==4)continue
					for(const c of at.get(v)||[]){
						if(c.a+c.b-v!==end.id||!g.nodes[v].through.some(pair=>pair.includes(b.id)&&pair.includes(c.id)))continue
						const ids=edges.get(c.id)
						if(ids.length!==1||claimed.has(ids[0])||rows.has(ids[0])||!edges.get(b.id).includes(ids[0]))continue
						if(!supported([a,b,c],g.nodes,im))continue
						out.push({stems:t.stems,path:[a.id,b.id,c.id],row:row[0],beam:ids[0]})
					}
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.beam===q.beam||p.stems.some(i=>q.stems.includes(i)))))
}
function apply({res,relations:r},p){
	const id=Math.max(-1,...r.beams.map(t=>t.id))+1
	const ss=p.stems.map(i=>r.stems.find(s=>s.id===i))
	const heads=r.heads.filter(h=>h.stems.some(i=>p.stems.includes(i)))
	const prior=structuredClone({stems:ss,heads})
	r.beams.push(beamPath(res,id,[...p.stems],p.path,[p.beam]))
	r.beamGroups.push([...p.stems])
	for(const s of ss){
		s.alternatives=[...(s.alternatives||[]),{source:'pen-row-exit',beamCount:s.beamCount}]
		Object.assign(s,{hypothesis:true,beams:[id],beamCount:1})
		r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:'joint'})
	}
	for(const h of heads)h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-row-exit',proof:p,beam:id,stems:p.stems,heads:heads.map(h=>h.id),prior,hypothesis:true})
}
module.exports={candidates,apply}
