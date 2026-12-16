'use strict'
const assert=require('assert/strict')
const {rasterTips}=require('./ink-tip')
const {supported}=require('./anchor-cycle')
const im={width:4,height:2,v:Uint8Array.from([1,1,1,1,0,0,0,0])}
const nodes=[{degree:1,pixels:[[0,0]]},{degree:1,pixels:[[3,0]]}]
const edge={a:0,b:1,points:[[0,0],[1,0],[2,0],[3,0.6]]}
const old=structuredClone(edge)
assert(!supported([edge],nodes,im))
assert(supported([rasterTips(edge,nodes)],nodes,im))
assert.deepEqual(old,edge)
im.v[1]=0
assert(!supported([rasterTips(edge,nodes)],nodes,im))
nodes[1].degree=3
assert.deepEqual(rasterTips(edge,nodes),edge)
nodes[1].degree=1
nodes[1].pixels.push([3,1])
assert.deepEqual(rasterTips(edge,nodes),edge)
