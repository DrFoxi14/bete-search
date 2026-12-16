'use strict'
const assert=require('node:assert/strict')
const {walk}=require('./shaft-cycle-chords')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
let checks=0
for(const swap of [false,true])for(const reverse of [false,true]){
	const transform=pts=>pts.map(([x,y])=>swap?[y,x]:[x,y])
	const test=(pixels,points,expected)=>{
		const im={width:12,height:12,v:new Uint8Array(144)}
		const g={nodes:[{pixels:transform(pixels)}]}
		const e={a:0,b:0,points:transform(points)}
		if(reverse)e.points.reverse()
		for(const [x,y] of [...g.nodes[0].pixels,...e.points])im.v[Math.round(x)+12*Math.round(y)]=1
		assert.equal(walk(e,g,im),expected)
		if(expected){
			assert(!continuous([sampled(e)],g.nodes,im))
			const [x,y]=e.points[1]
			im.v[Math.round(x)+12*Math.round(y)]=0
			assert(!walk(e,g,im))
		}
		checks++
	}
	// The rounded endpoints meet diagonally. A subpixel sample between
	// them would touch an unused background pixel.
	test([[2,3],[3,3],[4,3]],[[2,3],[2.1,2.1],[2.7,0.6],[4,1],[4,2],[4,3]],true)
	// Connected set with an out-of-order jump.
	test([[2,3],[3,3],[4,3]],[[2,3],[4,1],[3,1],[2,2],[4,2],[4,3]],false)
	// Connected arc, but the two portions of the junction never meet.
	test([[2,3],[4,3]],[[2,3],[2,2],[3,1],[4,2],[4,3]],false)
}
console.log({checks})
