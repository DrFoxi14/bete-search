'use strict'
const assert=require('node:assert/strict')
const {distinctDots}=require('./score-ink-reference')
const {duration}=require('./score-duration-reference')
function fixture(change={}){
	const head={id:1,cls:'noteheadFull',out:[2,3],in:[]}
	const dot={id:2,cls:'augmentationDot',left:9,top:4,w:2,h:1,mask:new Uint8Array([1,1]),in:[1],out:[]}
	const nodes=[head,dot,{...dot,id:3,...change}]
	return {nodes,byId:new Map(nodes.map(n=>[n.id,n]))}
}
const original=fixture(),before=structuredClone(original)
const {reference,duplicates}=distinctDots(original)
assert.equal(duplicates.length,1)
assert.equal(duration(original,1,16),28n)
assert.equal(duration(reference,1,16),24n)
assert.deepEqual(original,before)
for(const change of [{left:10},{top:5},{mask:[1,0]},{in:[4]},{out:[5]},{cls:'staccato'},{mask:null},{w:1,h:2}]){
	assert.equal(distinctDots(fixture(change)).duplicates.length,0)
}
