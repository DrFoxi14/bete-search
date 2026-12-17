'use strict'
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
// The first and last subpixel representatives can round off the ink.
// Use the original node pixels at both ends, keeping every interior sample.
function path(e,nodes,im){
	const points=sampled(e).points.slice(1,-1)
	if(!nodes[e.a].pixels.length||!nodes[e.b].pixels.length)return
	if(!continuous([{...e,points}],nodes,im))return
	return [...nodes[e.a].pixels,...points,...nodes[e.b].pixels].map(([x,y])=>[Math.round(x),Math.round(y)])
}
module.exports={path}
