'use strict'
const assert=require('node:assert/strict')
const {beamPath}=require('./pen-beam-path')
for(let n=1;n<=8;n++){
	const nodes=Array.from({length:n+1},(_,i)=>({x:i/n,y:-i/n}))
	for(let mask=0;mask<2**n;mask++){
		const edges=nodes.slice(1).map((_,i)=>mask&(1<<i)?{a:i,b:i+1}:{a:i+1,b:i})
		const res={graph:{nodes,edges},lines:[{id:0,thickness:1}]}
		const path=edges.map((_,i)=>i)
		for(const ids of [path,[...path].reverse()]){
			const b=beamPath(res,0,[0,1],ids,[0])
			assert.deepEqual([[b.x1,b.y1],[b.x2,b.y2]].sort(),[[0,-0],[1,-1]])
		}
	}
}
const res={graph:{nodes:[],edges:[{a:0,b:1},{a:1,b:0},{a:2,b:3}]}}
assert.throws(()=>beamPath(res,0,[],[],[]),/nonempty/)
assert.throws(()=>beamPath(res,0,[],[0,1],[]),/Repeated/)
assert.throws(()=>beamPath(res,0,[],[0,2],[]),/Disconnected/)
console.log('Beam endpoints across 1020 path representations OK')
