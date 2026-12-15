'use strict'
const assert=require('assert/strict')
const {pathEnds}=require('./connectors')
const {shared}=require('./orphans')
const edges=items=>items.map(([a,b])=>({a,b}))
const chain=[[1,2],[3,2],[3,4]]
assert.deepEqual(pathEnds(edges(chain)),[1,4])
assert.deepEqual(pathEnds(edges(chain.slice().reverse())).sort(),[1,4])
assert.deepEqual(pathEnds(edges([...chain,[2,5]])),[])
assert.deepEqual(pathEnds(edges([...chain,[5,6],[6,7],[7,5]])),[])
const im={width:3,height:3,v:Buffer.alloc(9,255)}
assert(shared([1,0],[1,2],im)&&shared([0,1],[2,1],im))
im.v[4]=0
assert(!shared([1,2],[1,0],im)&&!shared([0,1],[2,1],im))
