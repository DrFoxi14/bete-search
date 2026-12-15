'use strict'
module.exports=function contacts({relations:r,res},im,{flip,lines}){
	const ids=new Map(res.lines.map(l=>[l.id,l]))
	const reserved=new Set([...r.stems,...r.beams,...r.barlines,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const free=res.lines.filter(l=>!reserved.has(l.id))
	const run=(p,f)=>{
		if(!p)return -1
		const x=Math.round(p[0]),y=Math.round(p[1])
		if(x<0||x>=im.width||y<0||y>=im.height)return -1
		const d=f?1:im.width
		let i=y*im.width+x
		if(!im.v[i])return -1
		let left=f?x:y
		while(left--&&im.v[i-d])i-=d
		return i
	}
	const staff=new Set()
	for(const l of lines)for(let i=1,u=l[0];i<l.length;i+=2,u++)staff.add(flip?u*im.width+l[i]:l[i]*im.width+u)
	const heads=[],bridges=[]
	for(const f of [flip,1-flip]){
		const owners=new Map()
		for(const s of r.stems){
			for(const pt of [s.freePoint,s.headPoint,...(ids.get(s.lineId)?.points||[])]){
				const k=run(pt,f)
				if(k===-1)continue
				if(!owners.has(k))owners.set(k,new Set())
				owners.get(k).add(s)
			}
		}
		for(const l of free){
			const samples=l.points.filter(pt=>run(pt,f)!==-1)
			if(!samples.length)continue
			const mid=samples[samples.length>>1].map(Math.round)
			const keys=samples.map(pt=>run(pt,f))
			const touched=new Set(keys.flatMap(k=>[...(owners.get(k)||[])]))
			if(!touched.size)continue
			if(touched.size===1){
				const s=[...touched][0]
				if(!s.heads.length&&s.headPoint&&s.freePoint&&keys.includes(run(s.headPoint,f))&&!keys.includes(run(s.freePoint,f))){
					heads.push({id:s.id,line:l.id,mid,dual:f!==flip,staff:staff.has(run(mid,flip)),beamed:s.beams.length>0})
				}
			}
			else{
				for(const b of r.beams){
					if(![...touched].every(s=>b.stems.includes(s.id)))continue
					const touches=[...touched].filter(s=>s.heads.length)
					if(touches.length<2)continue
					const hit=new Set(touches.map(s=>run(s.freePoint,f)).filter(k=>keys.includes(k))).size
					if(!samples.some(pt=>!staff.has(run(pt,flip))))continue
					bridges.push({id:b.id,line:l.id,dual:f!==flip,staff:staff.has(run(mid,flip)),hit,n:touches.length})
				}
			}
		}
	}
	return {heads,bridges}
}
