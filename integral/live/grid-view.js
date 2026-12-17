'use strict'
// Project display coordinates only. Numeric graph IDs and staff steps are
// invariant. Avoid transforming aliased samples twice or editing engine data.
function projectView(view,factor){
	if(factor===1)return view
	const g=JSON.parse(JSON.stringify(view))
	const value=x=>factor*x+(factor-1)/2
	function points(path){
		for(const p of path||[]){
			p[0]=value(p[0])
			p[1]=value(p[1])
		}
	}
	for(const item of [...g.stems,...g.beams,...g.bars,...g.signs]){
		for(const key of ['x1','y1','x2','y2'])if(Number.isFinite(item[key]))item[key]=value(item[key])
		for(const path of item.paths||[])points(path)
	}
	for(const h of g.heads){
		h.x=value(h.x)
		h.y=value(h.y)
		for(const path of h.rowProof?.sharedPaths||[])points(path)
		const row=h.rowProof
		for(const port of row?.interlaced?.ports||[])points(port.pixels)
		for(const span of row?.interlaced?.spans||[])points(span.lobes)
		for(const port of row?.end?.row||[])points(port.pixels)
		points(row?.end?.shaft?.pixels)
		for(const p of [h.spaceProof,h.whiteProof]){
			if(!p)continue
			for(const c of p.cuts)for(const path of [c.ink,c.paper,c.row])points(path)
			for(const path of p.enclosure?.ports||[])points(path)
			points(p.terminal?.path)
			points(p.crossing?.path)
			points(p.island?.boundary)
			if(p.island?.point)points([p.island.point])
		}
	}
	return g
}
module.exports={projectView}
