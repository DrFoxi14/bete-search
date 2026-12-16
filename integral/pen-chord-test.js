'use strict'
const assert=require('node:assert/strict')
const {traverse,splitPaper}=require('./pen-chord')
const rows=new Map([[10,0],[11,1],[12,2]])
const g={edges:[{a:0,b:1},{a:1,b:2}],nodes:[
	{through:[[2,3]]},{through:[[0,1],[4,5]]},{through:[[6,7]]}]}
const edges=new Map([[2,[10]],[3,[10]],[4,[11]],[5,[11]],[6,[12]],[7,[12]]])
assert.deepEqual(traverse(g,0,[1,0],rows,edges).visits,[0,1,2])
assert.deepEqual(traverse(g,2,[0,1],rows,edges).visits,[2,1,0])
rows.set(12,0)
assert(!traverse(g,0,[0,1],rows,edges))
rows.set(12,2)
g.nodes[1].through.shift()
assert(!traverse(g,0,[0,1],rows,edges))
const im={width:6,height:5,v:new Uint8Array(30).fill(1)}
const faces=[[1,1,2],[3,1,1],[3,2,2]].map(([y,l,r],id)=>{
	for(let i=l;i<=r;i++)im.v[y*6+i]=0
	return {id,runs:[[y,l,r]],boundary:{edges:[id]}}
})
const graph={edges:[{points:[[0,2],[1,2],[2,2],[3,2]]}]}
const read=()=>splitPaper(graph,[0],faces,[1,0],im)
assert(!read())
faces[2].boundary.edges.push(1)
assert.deepEqual(read().pair,[0,1])
graph.edges[0].points.reverse()
assert.deepEqual(read().pair,[0,1])
im.v.fill(1)
assert(!read())
