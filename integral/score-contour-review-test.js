'use strict'
const assert=require('node:assert/strict')
const {requests,reconcile}=require('./score-contour-review')
const {conflicts}=require('./score-system-bars')
const bars=[0,1],side=(staff,ticks)=>({staff,bars,options:ticks.map(v=>({ticks:String(v)}))})
const model={blocked:[],parallel:[{ids:[0,1,2],ticks:[]}],sides:[side(0,[4,6]),side(1,[12,15]),side(2,[12,18])]}
const ask=()=>requests({model,conflicts:conflicts(model)},'2')
const query=ask()
assert.equal(query.length,1)
assert.equal(query[0].target,'12')
assert.deepEqual(query[0].options,[0])
const proof={joints:[0,1,2,3]},r={signals:[{source:'pen-space-contour',proof,heads:[4]}]}
const domain={head:4,choices:[{staff:0,bars,placements:[{option:0,total:'12'},{option:1,total:'14'},{option:1,total:'12'}]}]}
const result=reconcile([{...query[0],proofs:[proof]}],r,{model:{contours:{domains:[domain]}}})
assert.equal(result.reconstructed,false)
assert.deepEqual(result.requests[0].answers[0].placements,[{option:0,total:'12'}])
assert.deepEqual(reconcile([{...query[0],proofs:[]}],r,{}).requests[0].answers,[])
model.sides[2]=side(2,[10])
assert.deepEqual(ask(),[])
model.blocked=[{reason:'empty',reasons:['empty','unordered-bars'],staff:3,bars}]
assert.deepEqual(ask(),[])
