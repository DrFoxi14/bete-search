'use strict'
const {decode,rim}=require('./ink-paper-circuits')
// Retrieval only. Preserve every competing cell, chord member and staff.
function boundaries(r,encoded,w){
	const {d}=r.frame
	const along=p=>p.x*d[0]+p.y*d[1]
	const point=k=>({x:k%w,y:Math.floor(k/w)})
	return encoded.map(({face,loops})=>{
		const path=decode(loops.find(t=>t.outer),w)
		let left=Infinity,right=-Infinity
		for(const k of rim(path,w)){
			const x=along(point(k))
			left=Math.min(left,x)
			right=Math.max(right,x)
		}
		return {face,left,right,sides:path.sides}
	})
}
function query(r,cells,w){
	const {d,n}=r.frame
	const along=p=>p.x*d[0]+p.y*d[1]
	const level=p=>p.x*n[0]+p.y*n[1]
	const point=k=>({x:k%w,y:Math.floor(k/w)})
	const queries=[]
	for(const {id:staff,rows} of r.staves){
		if(rows.length<2)continue
		const hs=r.heads.filter(h=>h.staff===staff).sort((a,b)=>along(a)-along(b))
		const bars=r.barlines.filter(b=>b.staves.includes(staff)&&Number.isFinite(b.U))
		const stems=new Map(r.stems.filter(s=>s.staff===staff).map(s=>[s.id,s]))
		for(const {face,left,right,sides} of cells){
			const first=hs.find(h=>along(h)>=left)
			if(!first||along(first)<=right||bars.some(b=>left<=b.U&&b.U<=along(first)))continue
			const members=new Set([first.id])
			for(const id of first.stems){
				const stem=stems.get(id)
				if(stem?.heads.includes(first.id))for(const h of stem.heads)members.add(h)
			}
			for(const h of hs){
				if(!members.has(h.id)||along(h)<=right||bars.some(b=>left<=b.U&&b.U<=along(h)))continue
				const j=rows.findIndex(t=>t.a+t.b*along(h)>=level(h))
				const i=j<0?rows.length-1:Math.max(1,j)
				const a=rows[i-1],b=rows[i]
				const offset=p=>level(p)-a.a-a.b*along(p)
				const space=p=>b.a-a.a+(b.b-a.b)*along(p)
				const gap=space(h),v=offset(h)
				if(gap<=0)continue
				let above=false,below=false
				for(const side of sides){
					const p=point(Math.floor(side/4))
					if(space(p)<=0){above=below=false;break}
					const sign=offset(p)*gap-v*space(p)
					if(sign<0)above=true
					if(sign>0)below=true
				}
				if(above&&below)queries.push({staff,head:h.id,face,first:first.id})
			}
		}
	}
	return {queries,conditional:true,reconstructed:false}
}
function search(r,encoded,w){
	return query(r,boundaries(r,encoded,w),w)
}
function fromPage({graph,review},im){
	const {relations}=require('./score-review-graph').project(graph,review,im)
	return search(relations,review.paperCircuits,im.width)
}
module.exports={search,fromPage,boundaries,query}
