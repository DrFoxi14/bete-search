'use strict'
const assert=require('node:assert/strict')
const {local,synchronize}=require('./score-local')
const event=(x,times)=>({staff:0,kind:'stem',lo:x,hi:x,retained:times.map((_,i)=>i),choices:times.map(t=>({ticks:String(t)}))})
const r={staves:[{id:0}],barlines:[0,1,2].map(id=>({id,U:id*10,staves:[0]}))}
const m={vars:[event(1,[2]),event(5,[2]),event(11,[2])],unit:'2',open:[],rows:[],independent:[0,1,2].map(i=>({ids:[i],rows:[]}))}
const trial=local(r,m)
assert.equal(trial.reconstructed,false)
assert.deepEqual(trial.uniform[0].ticks,[])
assert.deepEqual(trial.uniform[0].requests,[{id:0,target:'2',deltas:['-2']},{id:1,target:'4',deltas:['2']}])
assert.equal(trial.polyphony.trials.length,1)
assert.equal(trial.polyphony.trials[0].witnesses[0].voices.length,2)
assert.deepEqual(trial.sides[0].readings[0].events.map(t=>t.onset),['0','2'])
m.vars[2]=event(11,[2,4])
assert.deepEqual(local(r,m).uniform[0].ticks,['4'])
assert.equal(local(r,m).sides[1].options.length,2)
m.open.push({reason:'ownership',staff:0,range:[3,4]})
assert.equal(local(r,m).sides.length,1)
m.open=[]
m.independent=[{ids:[0,2],rows:[]},{ids:[1],rows:[]}]
assert(local(r,m).blocked.every(t=>t.reasons.includes('external-contact')))
const sides=[[1,2],[2,3],[2,3]].map((values,i)=>({ids:[i],bars:i===2?[1,2]:[0,1],options:values.map(t=>({ticks:String(t)}))}))
assert.deepEqual(synchronize(sides,[[1,2]]).uniform[0].ticks,['2'])
sides[2].ids=[0]
assert.throws(()=>synchronize(sides,[]),/Shared incidence/)
console.log('Local order, duration constraints and voice alternatives passed')
