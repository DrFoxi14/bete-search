'use strict'
const {sampled}=require('./anchor-cycle')

// Keep the carrier and its adjacent foreground as distinct labels on the
// unmodified raster. Report components touching the interior trace and
// the supplied incident arcs. No distance or width estimate is involved.
function rimPaths(carrier,trace,arcs,im){
	const {width:w,height:h,v}=im
	const key=([x,y])=>Math.round(x)+w*Math.round(y)
	const neighbors=k=>{
		const x=k%w,list=[]
		for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
			const j=k+dx+dy*w
			if(j!==k&&x+dx>=0&&x+dx<w&&v[j])list.push(j)
		}
		return list
	}
	const footprint=line=>{
		const cells=new Set()
		for(const [a,b] of sampled(line).points){
			for(const x of [Math.floor(a),Math.ceil(a)])for(const y of [Math.floor(b),Math.ceil(b)]){
				if(x>=0&&x<w&&y>=0&&y<h&&v[x+y*w])cells.add(x+y*w)
			}
		}
		return cells
	}
	const cells=footprint(carrier),path=footprint(trace)
	if(!path.size||[...path].some(k=>!cells.has(k))||sampled(trace).points.some(p=>!v[key(p)]))return []
	const rim=new Set(),contacts=new Set()
	for(const k of cells)for(const j of neighbors(k))if(!cells.has(j))rim.add(j)
	for(const k of path)for(const j of neighbors(k))if(rim.has(j))contacts.add(j)
	const marks=arcs.map(e=>new Set(sampled(e).points.map(key)))
	const out=[]
	for(const k of contacts){
		if(!rim.has(k))continue
		const seen=new Set([k])
		rim.delete(k)
		for(const i of seen)for(const j of neighbors(i))if(rim.delete(j))seen.add(j)
		const hits=marks.flatMap((m,i)=>[...seen].some(j=>m.has(j))?[i]:[])
		if(hits.length&&[...seen].some(j=>contacts.has(j)&&marks.every(m=>!m.has(j))))out.push(hits)
	}
	return out
}
module.exports={rimPaths}
