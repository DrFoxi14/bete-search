'use strict'
// A fitted endpoint can round off its own ink. Use only the unique
// raster witness of a terminal node, never a search in neighbouring ink.
function terminalSample(edge,nodes,v){
	const n=nodes[v]
	if(n.degree!==1||n.pixels.length!==1||edge.a===edge.b||edge.a!==v&&edge.b!==v)return
	const points=edge.points.slice(),i=edge.a===v?0:points.length-1
	if(!points[i]||points[i][0]!==n.x||points[i][1]!==n.y)return
	points[i]=n.pixels[0]
	return {...edge,points}
}
module.exports={terminalSample}
