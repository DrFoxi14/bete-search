'use strict'
const assert=require('node:assert/strict')
const {mapPaper}=require('./white-map')
const {neighbor}=require('./white-neighbor')
const im={width:9,height:9,v:new Uint8Array(81)}
for(let i=0;i<9;i++){
	for(const y of [0,4,8])im.v[9*y+i]=255
	for(const x of [0,8])im.v[9*i+x]=255
}
for(let y=0;y<3;y++)im.v[9*y+4]=255
const atlas=mapPaper(im)
const nodes=[[0,4],[8,4],[4,0],[4,2]].map(([x,y],id)=>({
	id,pixels:[[x,y]],kind:id===3?'end':'junction',degree:id===3?1:3
}))
const edges=[[0,1],[2,3]].map(([a,b],id)=>({
	id,a,b,points:[nodes[a].pixels[0],nodes[b].pixels[0]],lineIds:[id]
}))
const faces=[
	{runs:[[1,1,3],[1,5,7],[2,1,3],[2,5,7],[3,1,7]],boundary:{edges:[0,1]}},
	{runs:[[5,1,7],[6,1,7],[7,1,7]],boundary:{edges:[0]}}
]
const g={nodes,edges,faces},t={region:atlas.labels[46],cuts:[{line:0}]}
const run=()=>neighbor(g,im,atlas,t,[edges[1]])
assert.equal(run().adjacent,atlas.labels[10])
assert.deepEqual(run().point,[4,2])
nodes[2].kind='end'
nodes[2].degree=1
assert(!run())
nodes[2].kind='junction'
faces[1].boundary.edges=[]
assert(!run())
faces[1].boundary.edges=[0]
faces[0].runs.pop()
assert(!run())
faces[0].runs.push([3,1,7])
im.v[4+9*4]=0
assert(!run())
assert(!neighbor(g,im,mapPaper(im),t,[edges[1]]))
console.log('white-neighbor OK')
