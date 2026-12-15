'use strict'
module.exports=function terminals({res,relations:r},im,{flip,lines}){
	const used=new Set([...r.stems,...r.beams,...r.barlines,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const byId=new Map(res.lines.map(l=>[l.id,l]))
	const key=(pt,f)=>{
		if(!pt)return -1
		const [x,y]=pt.map(Math.round)
		if(x<0||y<0||x>=im.width||y>=im.height)return -1
		let k=y*im.width+x
		if(!im.v[k])return -1
		let i=f?x:y
		const d=f?1:im.width
		while(i--&&im.v[k-d])k-=d
		return k
	}
	const staff=new Set()
	for(const l of lines)for(let i=1,u=l[0];i<l.length;i+=2,u++)staff.add(flip?u*im.width+l[i]:l[i]*im.width+u)
	const ends=pts=>[pts[0],pts.at(-1)]
	const out=[]
	for(const f of [flip,1-flip]){
		const owners=new Map()
		for(const s of r.stems){
			if(!s.heads.length||!s.freePoint||!s.headPoint)continue
			const pts=byId.get(s.lineId)?.points||[]
			const samples=[s.freePoint,...ends(pts),...pts]
			for(const [i,pt] of samples.entries()){
				const k=key(pt,f)
				if(k<0||k===key(s.headPoint,f))continue
				if(!owners.has(k))owners.set(k,new Map())
				if(!owners.get(k).has(s))owners.get(k).set(s,i<3)
			}
		}
		for(const l of res.lines)if(!used.has(l.id)){
			const pts=l.points.filter(q=>key(q,f)>=0)
			if(!pts.length)continue
			const [a,b]=ends(pts).map(q=>key(q,f))
			if(a===b||!owners.has(a)||!owners.has(b))continue
			const separate=pts.some(q=>key(q,f)!==a&&key(q,f)!==b&&!staff.has(key(q,flip)))
			for(const [s,t] of owners.get(a))for(const [u,v] of owners.get(b)){
				if(s===u||s.staff!==u.staff)continue
				const groups=r.beams.filter(g=>g.stems.includes(s.id)&&g.stems.includes(u.id)).map(g=>g.id)
				out.push({line:l.id,pair:[s.id,u.id],groups,ends:+t+v,separate,dual:f!==flip})
			}
		}
	}
	return out
}

// Both ends must have distinct owners. A single shared run cannot count twice.
module.exports.apply=function attach(input,im,frame){
	const candidates=module.exports(input,im,frame)
	const {relations:r,res}=input
	const changes=[]
	const raw=new Map(res.lines.map(l=>[l.id,l]))
	for(const z of candidates){
		if(candidates.some(t=>t!==z&&t.line===z.line))continue
		const [a,b]=z.pair.map(id=>r.stems.find(s=>s.id===id))
		const l=raw.get(z.line)
		if(l.gaps)continue
		if(z.groups.length===1){
			const beam=r.beams.find(t=>t.id===z.groups[0])
			if(a.beamCount!==b.beamCount||a.beamCount<=beam.lineIds.length)continue
			beam.lineIds.push(l.id)
			changes.push({...z,beamId:beam.id})
		}else if(!z.dual&&z.ends===2&&!a.beams.length&&!b.beams.length){
			const ends=[l.points[0],l.points.at(-1)]
			const v=1-frame.flip
			const extensions=[]
			for(const [i,s] of [a,b].entries()){
				const [u,w]=[s.headPoint[v],s.freePoint[v]]
				const pt=ends[i]
				const pts=raw.get(s.lineId).points
				const onEnd=[pts[0],pts.at(-1),s.freePoint].some(q=>require('./orphans').shared(pt,q,im)&&Math.round(pt[frame.flip])===Math.round(q[frame.flip]))
				if(!onEnd||(pt[v]-u)*(w-u)<=0)break
				extensions.push((pt[v]-w)*(w-u)>0?pt:s.freePoint)
			}
			if(extensions.length!==2)continue
			const id=1+Math.max(-1,...r.beams.map(t=>t.id))
			r.beams.push({id,lineId:l.id,lineIds:[l.id],stems:z.pair,...l.seg,hypothesis:true})
			for(const [i,s] of [a,b].entries()){
				r.links.beamStem.push({beamId:id,stemId:s.id,hypothesis:true})
				s.beams.push(id)
				s.beamCount=s.beams.length
				if(extensions[i]===s.freePoint)continue
				changes.push({id:s.id,from:[[s.x1,s.y1],[s.x2,s.y2]],to:[s.headPoint,extensions[i]]})
				s.freePoint=extensions[i]
				;[s.x1,s.y1]=s.headPoint
				;[s.x2,s.y2]=s.freePoint
			}
			changes.push({...z,beamId:id})
		}
	}
	return changes
}
