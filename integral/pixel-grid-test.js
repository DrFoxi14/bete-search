'use strict'
const assert=require('node:assert/strict')
const {grid}=require('./pixel-grid')
for(const width of [3,4,5])for(const factor of [2,3,4,5,7]){
	const height=3,w=width*factor,h=height*factor
	const base=Uint8Array.from({length:width*height},(_,k)=>k%width===1||k===width?255:0)
	const v=Uint8Array.from({length:w*h},(_,k)=>base[Math.floor(k%w/factor)+width*Math.floor(k/w/factor)])
	const before=v.slice()
	assert.deepEqual(grid({width:w,height:h,v}),{factor,image:{width,height,v:base}})
	assert.deepEqual(v,before)
	v[0]=255
	assert.equal(grid({width:w,height:h,v}).factor,1)
}
console.log('pixel-grid OK')
