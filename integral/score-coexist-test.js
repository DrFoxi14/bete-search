'use strict'
const assert=require('node:assert/strict')
const {coexist}=require('./score-coexist')
const {compare}=require('./score-sequence-reference')
const chain={ids:[0,1],links:[[0,1],[1,2]]}
const systems=[[0,2],[1,2]].map((bars,i)=>({bars,sides:[i],common:[{ticks:i?'4':'8'}]}))
const sides=systems.map((s,i)=>({ids:[0],options:[{ticks:s.common[0].ticks,picks:[0]}]}))
function attempt(onset,pick=0){
	const readings=systems.map(({bars},id)=>({id,result:{bars,unique:true,witnesses:[{parts:[{index:id,readings:[{
		option:0,events:[{id:0,onset:id?'0':onset,pick:id?pick:0,ticks:'4'}]
	}]}]}]}}))
	return coexist({systems,sides},chain,readings)
}
assert.equal(attempt('4')[0].events.length,1)
assert.deepEqual(attempt('3'),[])
assert.deepEqual(attempt('4',1),[])
sides[1].options[0].picks=[1]
assert.deepEqual(attempt('4'),[])
// A competing note must never be scored as a rest.
const rest={id:1,cls:'restQuarter',out:[2],left:0,w:2,top:0,h:2,mask:new Uint8Array([1,1,1,1])}
const staff={id:2,cls:'staff',out:[]}
const d={relations:{frame:{d:[1,0]},symbols:[{kind:'pauză-pătrime',id:0,edges:[0]}],barlines:[{id:0,U:0},{id:1,U:2}]},
	res:{graph:{edges:[{points:[[1,1]]}]}}}
const gt={nodes:[rest,staff],byId:new Map([[1,rest],[2,staff]])}
const m={vars:[{kind:'rest',ref:0,choices:['rest','note'].map(reading=>({reading,d:0,count:0}))}]}
const o={sides:[{bars:[0,1],readings:[0,1].map(option=>({option,events:[{id:0,pick:option}]}))}]}
const v={sides:[{options:[{ticks:'4'},{ticks:'4'}]}]}
assert.deepEqual(compare(d,{heads:[],stems:[]},gt,m,v,o)[0].matches.map(t=>t.option),[0])
// A restricted trial inherits totals from the original full inventory.
// A shared duration alone is insufficient if shared picks disagree.
const {solveIntervals}=require('./score-time')
const trial={
	systems:[{bars:[0,1],sides:[0,1],common:['2','4','6','8'].map(ticks=>({ticks}))}],
	sides:[['2','4','6','8'],['4','6','8']].map((times,i)=>({ids:[0],options:times.map(ticks=>({
		ticks,picks:[ticks==='4'?i:0]
	}))}))
}
const all=solveIntervals(trial,[0],[[0,1]])
assert.deepEqual(all.map(s=>s.intervals[0].ticks),['6','8'])
assert.deepEqual(solveIntervals(trial,[0],[[0,1]],true),all.slice(0,1))
trial.sides[1].options=[]
assert.deepEqual(solveIntervals(trial,[0],[[0,1]]),[])
