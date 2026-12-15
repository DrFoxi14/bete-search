'use strict'
const assert=require('assert/strict')
const chords=require('./chords')
const contacts=require('./contacts')
const crossings=require('./crossings')
const im={width:5,height:5,v:Buffer.alloc(25,255)}
const s={id:1,heads:[0],beams:[],staff:0,lineIds:[1]}
const u={id:3,kind:'masă',touches:{heads:[],barlines:[],beams:[],stems:[1],rows:[[0,0]]}}
const graph={masses:[{id:3,x:2,y:2,runs:[[2,1,3]],nodes:[0]}],
	edges:[1,1,2,2].map((id,i)=>({a:0,b:i+1,lineIds:[id]}))}
const page={relations:{unexplained:[u],stems:[s],staves:[{id:0,rows:[{lineIds:[2]}]}]},res:{graph}}
assert.equal(chords(page,im).length,1)
graph.edges.reverse()
assert.equal(chords(page,im).length,1)
for(const e of graph.edges)e.lineIds=[1,2]
assert.equal(chords(page,im).length,0)
u.touches.rows.push([0,1])
assert.equal(chords(page,im).length,1)
u.touches.stems.push(2)
assert.equal(chords(page,im).length,0)
u.touches.stems.pop()
im.v[12]=0
assert.equal(chords(page,im).length,0)
im.v[12]=255
const lines=[{id:1,points:[[1,0],[1,4]]},{id:2,points:[[3,0],[3,4]]},{id:3,points:[[0,2],[4,2]]}]
const stems=[1,2].map(i=>({id:i,freePoint:[1,2],heads:[i],headPoint:[1,0],lineId:i,lineIds:[i]}))
const group={relations:{stems,beams:[{id:0,stems:[1,2],lineIds:[]}],staves:[],barlines:[]},res:{lines}}
for(const flip of [0,1]){
	const {bridges}=contacts(group,im,{flip,lines:[]})
	assert(bridges.length&&bridges.every(b=>b.hit===1))
}
assert.equal(crossings(group,im).length,1)
im.v[11]=0
assert.equal(crossings(group,im).length,0)
