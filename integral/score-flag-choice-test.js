'use strict'
const assert=require('node:assert/strict')
const {flagReading}=require('./score-flag-choice')
const r={stems:[{id:7,heads:[4],beams:[],beamCount:0}],signals:[{source:'pen-flag-shared-row',
	kind:'steag-ambiguu',flags:1,proof:{stem:7,head:4,edges:[1,2],strokes:[3]}}]}
const m={vars:[{kind:'stem',ref:7,choices:[{flag:0,count:1,unlinked:1},{flag:1,count:0,unlinked:0}]}]}
const v={sides:[{ids:[0,1],options:[{picks:[0,0]},{picks:[1,0]}]}]}
const trials=[0,1].map(option=>({result:{unique:true},assumptions:[],review:{index:0,option,ticks:'4',
	event:{id:0,pick:option,onset:'2',ticks:'2'}}}))
for(const ts of [trials,trials.slice().reverse()]){
	const t=flagReading(r,m,v,ts)
	assert.equal(t.review.option,1)
	assert.equal(t.control.review.option,0)
}
for(const mutate of [
	({r})=>r.signals[0].proof.edges=[],
	({r})=>r.stems[0].beams.push(2),
	({r})=>r.signals.push(r.signals[0]),
	({v})=>v.sides[0].options[0].picks[1]=1,
	({m})=>m.vars[0].choices[0].unlinked=0,
	({trials})=>trials[1].review.event.onset='3',
	({trials})=>trials[0].result.unique=false
]){
	const t=structuredClone({r,m,v,trials})
	mutate(t)
	assert.equal(flagReading(t.r,t.m,t.v,t.trials),undefined)
}
