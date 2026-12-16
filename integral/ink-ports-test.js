'use strict'
const assert=require('assert/strict')
const {portSupport}=require('./ink-ports')
const im={width:5,height:3,v:new Uint8Array(15).fill(1)}
const mass={runs:[[1,0,0]],nodes:[0]}
const g={nodes:[{pixels:[[4,1]]}],masses:[mass],edges:[]}
const check=()=>portSupport(g,im)(mass)
assert(check())
const wall={points:[[2,0],[2,2]]}
g.edges.push(wall)
assert(!check())
wall.points.reverse()
assert(!check())
g.edges=[]
g.masses.push({runs:[[0,2,2],[1,2,2],[2,2,2]]})
assert(!check())
g.masses.pop()
for(const i of [2,7,12])im.v[i]=0
assert(!check())
im.v[7]=1
assert(check())
mass.runs.push([1,4,4])
assert(!check())
mass.runs.pop()
im.v[9]=0
assert(!check())
