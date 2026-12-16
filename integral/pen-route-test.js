'use strict'
const assert=require('node:assert/strict')
const {draw,extract}=require('./pen-scenes')
const {detect}=process.argv.includes('--junction')?require('./pen-junction'):require('./pen-route')
// Keep the original graph and remove only the exclusive ink of the
// connector from a copy. A stale skeleton cannot justify the pair.
for(const slope of [-30,0,15])for(let turn=0;turn<4;turn++){
	const scene=draw('pair',{slope,turn,shift:-15,lean:21})
	const {res,relations}=extract(scene)
	const {v,size,layers}=scene
	const read=v=>detect(res,relations.staves,{width:size,height:size,v})
	const before=read(v)
	assert.equal(before.pairs.length,1)
	const copy=v.slice()
	for(const k of layers.beam){
		if(Object.entries(layers).every(([name,pixels])=>name==='beam'||!pixels.has(k)))copy[k]=0
	}
	assert.equal(read(copy).pairs.length,0)
	assert.deepEqual(read(v),before)
}
