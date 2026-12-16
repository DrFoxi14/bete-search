'use strict'
// A free end with a single source pixel has an exact raster representative.
// Only the endpoint changes in this view. The graph remains immutable.
function rasterTips(e,nodes){
	const points=e.points.slice()
	for(const [id,k] of [[e.a,0],[e.b,points.length-1]]){
		const n=nodes[id]
		if(n.degree===1&&n.pixels.length===1&&points.length>1)points[k]=n.pixels[0]
	}
	return {...e,points}
}
module.exports={rasterTips}
