'use strict'
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const key=p=>p.map(Math.round).join()
function partition(g,r,h,joint,parent,es,line,ink){
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const carrier=es.filter(e=>ink(line).includes(e)),free=es.filter(e=>!carrier.includes(e))
	if(!carrier.length||free.length<2)return
	const end=Math.max(U([h.x,h.y]),...[parent,...carrier].flatMap(e=>e.points.map(U)))
	if(!free.every(e=>e.points.every(p=>U(p)>end)))return
	// All off-carrier branches must meet on original ink, even without
	// using any of the contracted junction's own pixels.
	const shared=new Set(g.nodes[joint].pixels.map(key))
	const sets=free.map(e=>new Set(e.points.map(key).filter(k=>!shared.has(k))))
	if(![...sets[0]].some(k=>sets.every(s=>s.has(k))))return
	return {carrier:ids(carrier),dot:ids(free)}
}
module.exports={partition}
