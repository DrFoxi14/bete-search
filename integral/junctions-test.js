'use strict'
const assert=require('assert/strict')
const {paths,continuations,joined,resolve,junctions}=require('./junctions')
function graph(edges){
	const adj=[]
	for(const [id,[a,b]] of edges.entries()){
		const e={id,a,b,lineIds:[1]}
		for(const i of [a,b])(adj[i]??=[]).push(e)
	}
	return adj
}
const diamond=graph([[0,1],[0,2],[1,3],[2,3],[3,4]])
for(const order of [diamond,diamond.map(es=>es.slice().reverse())]){
	assert.deepEqual(paths(order,1,0).map(t=>t.path[0]).sort(),[1,2])
}
const fork=graph([[0,1],[1,2],[2,3],[2,4]])
assert.deepEqual([...continuations(fork,0,1)],[0,1])
fork[1][1].lineIds=[]
assert.deepEqual([...continuations(fork,0,1)],[0])
const a={line:1,partner:2,region:1,support:3},b={line:2,partner:1,region:2,support:4}
assert(resolve([a,b]).every(t=>!t.pending))
assert(resolve([a,b,{...b,line:5}]).every(t=>t.pending))
const im={width:10,height:10,v:Buffer.alloc(100,255)}
assert(joined({points:[[1,1],[4,4]]},{points:[[5,5],[8,8]]},im))
im.v[55]=0
assert(!joined({points:[[1,1],[4,4]]},{points:[[5,5],[8,8]]},im))

// One continuation enters a staff boundary, two end in ink on either side.
const nodes=[5,1,1,1,1,3,1,1].map((degree,id)=>({id,degree,x:3,y:3,through:[]}))
nodes[0].through=[[0,4],[1,2]]
const edges=[[0,1,[1]],[0,2,[2,3]],[0,3,[2]],[0,4,[3]],[0,5,[1,4]],[5,6,[4]],[5,7,[4]]]
	.map(([a,b,lineIds],id)=>({id,a,b,lineIds}))
const input={res:{graph:{nodes,edges},lines:[{id:1,gaps:0,points:[[3,3],[4,4]]}]},
	relations:{staves:[{id:0,rows:[{lineIds:[4]},{lineIds:[]}]}],stems:[],beams:[],barlines:[]}}
assert.equal(junctions(input,im).length,1)
nodes[0].through=[[0,4],[1,4]]
assert.deepEqual(junctions(input,im),[])
const {ordered,consecutive}=require('./junctions')
const seq=ordered(['0/2','0/2','0/1','0/0'].map(k=>new Set([k])))
assert.deepEqual(seq,['0/2','0/1','0/0'])
assert(consecutive('0/3',seq))
assert(!consecutive('0/3',[...seq,'0/1']))
assert(!consecutive('0/3',['0/1','1/2']))
assert(!consecutive('0/3',['0/1','0/3']))
