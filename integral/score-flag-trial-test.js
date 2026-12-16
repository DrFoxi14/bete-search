'use strict'
const assert=require('node:assert/strict')
const {local}=require('./score-local')
const {flagTrial}=require('./score-flag-trial')
const proof={other:2,stem:1,staff:0,peers:[]}
const r={staves:[{id:0}],barlines:[0,10].map((U,id)=>({id,U,staves:[0]})),
	signals:[{kind:'steag-ambiguu',source:'pen-flag-return-tip',flags:1,stems:[1],proof}]}
const m={unit:32,vars:[{kind:'stem',staff:0,ref:1,lo:4,hi:4,retained:[0,1],choices:[{flag:0,ticks:'8'},{flag:1,ticks:'4'}]}],
	independent:[{ids:[0],rows:[]}],open:[{reason:'note-or-flag',staff:0,ref:2,range:[4,7]}]}
const old=structuredClone({r,m})
assert.equal(local(r,m).sides.length,0)
const trial=flagTrial(r,m)
assert(trial.conditional&&!trial.reconstructed)
assert.deepEqual(trial.model.sides[0].readings,[{option:0,events:[{id:0,pick:1,onset:'0',ticks:'4'}]}])
assert.deepEqual({r,m},old)
for(const change of [
	({r})=>r.signals[0].proof.peers.push(3),
	({r})=>r.signals.push(r.signals[0]),
	({r})=>r.signals.push({kind:'steag-ambiguu',flags:2,stems:[1]}),
	({r})=>r.barlines.push({U:6,id:2,staves:[0]}),
	({m})=>m.vars[0].retained=[0],
	({m})=>m.open[0].range=null,
	({m})=>m.open[0].reason='bar-or-note'
]){
	const copy=structuredClone(old)
	change(copy)
	assert.equal(flagTrial(copy.r,copy.m),null)
}
m.open.push({reason:'bar-or-note',staff:0,ref:3,range:[5,6]})
assert.equal(flagTrial(r,m).model.sides.length,0)
console.log('Flag trial keeps the base model and unrelated ownership conflicts')
