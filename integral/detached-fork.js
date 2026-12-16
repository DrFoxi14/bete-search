'use strict'
const {detachedRings}=require('./detached-ring')
const {terminalSample}=require('./terminal-sample')

// Both branches must terminate independently on the same carrier.
// The junction remains the detached end, never a fabricated contact.
function forkEnd({sides,v,g,incident,valid,line}){
	if(sides.length!==2)return
	const ends=sides.map(e=>e.a===v?e.b:e.a)
	if(ends[0]===ends[1]||ends.some(i=>incident[i].length!==1||g.nodes[i].masses.length))return
	if(sides.some(e=>!e.lineIds.includes(line)))return
	const branches=sides.map((e,i)=>terminalSample(e,g.nodes,ends[i]))
	if(branches.some(e=>!e)||!valid(branches))return
	return branches
}
function forkRings(ctx,im){
	return detachedRings(ctx,im,null,forkEnd)
}
module.exports={forkRings}
