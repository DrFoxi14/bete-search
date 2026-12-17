'use strict'
const assert=require('node:assert/strict')
const {join}=require('./score-owner-join')
const {clocks}=require('./score-owner-clocks')
const vars=[0,1,2].map((lo,i)=>({kind:'stem',lo,hi:lo,ref:i,choices:[{ticks:'4'}],retained:[0]}))
const m={vars,rows:[],independent:vars.map((_,i)=>({ids:[i],rows:[]}))}
const lanes=[{staff:0,bars:[0,1],events:[0,1]},{staff:1,bars:[0,1],events:[2]}]
const domains=[{id:1,lanes:[0,1]}]
const both=join(m,lanes,domains)
assert.deepEqual(both.solutions.map(q=>q.owners),[[0],[1]])
assert(both.solutions.every(t=>!t.compatible))
assert.equal(clocks(m,both).length,2)
vars[2].lo=1
assert.deepEqual(join(m,lanes,domains).solutions.map(q=>q.owners),[[0]])
vars[2].lo=2
const silent=[{...lanes[0],events:[0,1,2]},{...lanes[1],events:[]}]
const rest={staff:1,bars:[0,1]}
assert.equal(join(m,silent,domains).solutions.length,1)
const alt=join(m,silent,domains,[rest])
assert.equal(alt.solutions[0].compatible,null)
assert.deepEqual(alt.solutions[0].requests,[{lane:1,target:'12'}])
assert.equal(alt.lines[1].options[0].ticks,null)
assert.equal(join(m,silent,domains,[rest,rest]).solutions.length,1)
assert.throws(()=>join(m,[lanes[0],lanes[0]],domains))
m.independent=[{ids:[0,1,2],rows:[]}]
assert.equal(join(m,[lanes[0]],domains),null)
