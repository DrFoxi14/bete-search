'use strict'
const assert=require('node:assert/strict')
const {loops}=require('./pen-reversal')
for(const flip of [false,true]){
	const im={width:5,height:5,v:new Uint8Array(25)}
	const arcs=[[[1,1],[2,1],[3,1],[3,2],[3,3]],[[1,1],[1,2],[1,3],[2,3],[3,3]]]
	const edges=arcs.map((points,id)=>({id,a:0,b:1,points}))
	for(const e of edges)for(const [x,y] of e.points)im.v[y*5+x]=1
	if(flip){
		edges[1].points.reverse()
		edges[1].a=1
		edges[1].b=0
	}
	const g={nodes:[{pixels:[]},{pixels:[]}],edges,faces:[{id:0,boundary:{edges:[0,1]},runs:[[2,2,2]]}]}
	const read=(edges=[])=>loops(g,{nodes:[0]},{edges},im)
	assert.deepEqual(read(),[{arcs:[0,1],face:0}])
	assert.deepEqual(read([1]),[])
	im.v[12]=1
	assert.deepEqual(read(),[])
	im.v[12]=0
	im.v[7]=0
	assert.deepEqual(read(),[])
}
