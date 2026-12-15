'use strict'
const assert=require('assert/strict')
const {separates}=require('./anchors')
const {supported}=require('./anchor-cycle')
const rows=new Map([[3,'0/1']])
const check=edges=>separates(edges,5,0,rows,['0/1'])
const route=[{a:0,b:1,lineIds:[1]},{a:1,b:2,lineIds:[1,3]},{a:2,b:3,lineIds:[1,5]}]
assert(check(route))
assert(check(route.map(e=>({...e,a:e.b,b:e.a})).reverse()))
assert(!check([route[0],route[2]]))
assert(!check([...route,{a:0,b:2,lineIds:[1]}]))
const nodes=[{pixels:[[0,0]]},{pixels:[[2,0]]}]
const edges=[{a:0,b:1,points:[[0,0],[2,0]]}]
const im={width:3,height:1,v:[1,1,1]}
assert(supported(edges,nodes,im))
assert.equal(edges[0].points.length,2)
im.v[1]=0
assert(!supported(edges,nodes,im))
console.log('anchors OK')
