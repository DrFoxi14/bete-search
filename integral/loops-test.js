'use strict'
const assert=require('assert/strict')
const {blocks,cycle}=require('./loops')
const commonEdge=require('./common-edge')
const edges=pairs=>pairs.map(([a,b],id)=>({a,b,id}))
const chain=edges([[1,2],[2,3],[3,4]])
assert.deepEqual(blocks(chain),[])
assert.deepEqual(cycle(edges([[1,2],[2,3],[3,1],[4,4]])),[])
const chord=edges([[1,2],[2,1],[2,3],[3,4],[4,5],[5,3],[5,6]])
const sizes=e=>blocks(e).map(a=>a.length).sort()
assert.deepEqual(sizes(chord),[2,3])
assert.deepEqual(sizes(chord.slice().reverse()),[2,3])
assert.deepEqual(sizes(edges([[1,1],[1,2]])),[1])
assert.deepEqual(sizes(edges([[1,2],[2,3],[3,1],[1,4],[4,3]])),[])
const stems=[1,2].map(id=>({id,lineId:id,lineIds:[id],heads:[id],beamCount:2}))
const page={relations:{stems,beams:[{id:0,lineIds:[3],stems:[1,2]}],barlines:[],staves:[]},
	res:{lines:[{id:4}],graph:{edges:[{id:0,a:1,b:2,lineIds:[1,2,4]}]}}}
assert.equal(commonEdge(page).length,1)
stems[0].beamCount=1
assert.deepEqual(commonEdge(page),[])
stems[0].beamCount=2
page.res.graph.edges[0].lineIds.push(3)
assert.deepEqual(commonEdge(page),[])
