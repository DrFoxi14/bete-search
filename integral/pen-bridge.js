'use strict'
const {supported}=require('./anchor-cycle')
const cell=p=>p.map(Math.round).join()
function gap(a,b,im){
	const dx=b[0]-a[0],dy=b[1]-a[1],steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))
	let blank=false,first,last
	for(let i=0;i<=steps;i++){
		const t=steps?i/steps:0,x=Math.round(a[0]+t*dx),y=Math.round(a[1]+t*dy)
		if(x<0||y<0||x>=im.width||y>=im.height)return
		if(!im.v[x+y*im.width]){
			if(!i||i===steps||last&&!blank)return
			if(!blank)first=[x,y]
			blank=true
			last=[x,y]
		}else blank=false
	}
	return first?{first,last}:null
}
function carriers(ctx,im){
	const {r,raw,rows,free}=ctx,out=[]
	const rail=new Set([...rows.keys()].flatMap(id=>raw.get(id).points.map(cell)))
	const claimed=new Set(r.symbols.flatMap(o=>o.lineIds||[]))
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	for(const group of r.signals){
		if(group.kind!=='punte-deschisă'||group.stems.length!==2||group.stems[0]===group.stems[1])continue
		const ss=group.stems.map(i=>r.stems.find(s=>s.id===i))
		if(!ss.every(s=>s?.freePoint&&s.headPoint&&s.staff===ss[0].staff&&!s.beams.length&&s.heads.length&&s.heads.every(id=>r.heads.some(h=>h.id===id&&h.hollow===false))))continue
		ss.sort((a,b)=>U(a.freePoint)-U(b.freePoint))
		const [a,b]=ss.map(s=>s.freePoint)
		const tips=ss.map(s=>ctx.g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tips.every(a=>a.length===1))continue
		const vertices=tips.map(t=>t[0])
		const incident=vertices.map(n=>ctx.g.edges.filter(e=>e.a===n.id||e.b===n.id))
		if(!incident.every((es,k)=>es.some(e=>e.lineIds.some(id=>ss[k].lineIds.includes(id)))))continue
		const options=[]
		for(const l of raw.values()){
			if(l.gaps||l.closed||!free(l.id)||claimed.has(l.id)||!l.points.length)continue
			const ends=[l.points[0],l.points.at(-1)].sort((a,b)=>U(a)-U(b))
			if(U(ends[0])<U(a)||U(ends[1])>U(b)||U(ends[0])===U(ends[1]))continue
			if(!l.points.some(p=>!rail.has(cell(p))))continue
			const left=gap(a,ends[0],im),right=gap(b,ends[1],im)
			if(left===undefined||right===undefined||left&&right)continue
			if(!supported([{a:0,b:0,points:l.points}],[{pixels:[]}],im))continue
			const holes=[left,right]
			if(!holes.every((hole,k)=>hole?vertices[k].degree===1:
				incident[k].some(e=>e.lineIds.includes(l.id)&&!e.lineIds.some(i=>ss[k].lineIds.includes(i)))))continue
			options.push({line:l.id,holes,ends,nodes:vertices.map(n=>n.id)})
		}
		if(options.length===1)out.push({stems:ss.map(s=>s.id),...options[0]})
	}
	return out.filter(t=>!out.some(q=>q!==t&&(q.line===t.line||t.stems.some(i=>q.stems.includes(i)))))
}
module.exports={gap,carriers}
function project(ctx,p){
	const {r}=ctx
	const id=Math.max(-1,...r.beams.map(b=>b.id))+1
	const [[x1,y1],[x2,y2]]=p.ends
	const stems=p.stems.map(i=>r.stems.find(s=>s.id===i))
	const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
	const prior=structuredClone({stems,heads})
	r.beams.push({id,lineId:p.line,lineIds:[p.line],x1,y1,x2,y2,stems:p.stems,hypothesis:true,open:true})
	r.beamGroups.push(p.stems)
	for(const [k,s] of stems.entries()){
		s.hypothesis=true
		s.alternatives=[...(s.alternatives||[]),{source:'punte-deschisă',beamCount:s.beamCount}]
		s.beams=[id]
		s.beamCount=1
		r.links.beamStem.push({beamId:id,stemId:s.id,contact:p.holes[k]?'detached':'joint',hypothesis:true})
	}
	for(const h of heads)h.duration=null
	r.signals.push({kind:'grindă-ambiguă',heads:heads.map(h=>h.id),stems:p.stems,prior,
		proof:p,hypothesis:true,source:'pen-bridge',note:'Contactele întrerupte rămân ipoteze. Valoarea ritmică este deschisă.'})
}
module.exports.project=project
