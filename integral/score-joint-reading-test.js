'use strict'
const assert=require('node:assert/strict')
const {covers,joint}=require('./score-joint-reading')
const {analyze}=require('./score-voices')
const {timeline}=require('./score-time')
const {ordered}=require('./score-ordered')
const note=(ticks,flag=0,d=0,count=0)=>({ticks:String(ticks),flag,d,count,hollow:false})
const quarter=note(4),eighth=note(2,1),dotted=note(3,1,1)
assert(!covers({choices:[quarter,eighth,dotted]},1))
assert(covers({choices:[quarter,eighth,dotted]},2))
assert(!covers({choices:[eighth,note(2,0,0,1)]},0))
assert(!covers({choices:[eighth,note(2,0,0,1)]},1))
assert(!covers({kind:'rest',choices:[{reading:'unassigned'}]},0))
function test(groups){
	const vars=groups.flatMap((rows,staff)=>rows.map((choices,i)=>({kind:'stem',staff,ref:i,heads:[i],lo:i,hi:i,choices,retained:choices.map((_,k)=>k)})))
	const m={vars,rows:[],unit:'4',assumptions:[],independent:vars.map((_,i)=>({ids:[i],rows:[]})),
		spans:[{bars:[0,1],staves:[0,1],events:vars.map((_,i)=>i),reasons:[]}]}
	const v=analyze(m)
	v.timeline=timeline(v,{staves:[{id:0},{id:1}],barlines:[0,1].map(id=>({id,U:id,staves:[0,1]}))})
	const before=structuredClone(v),trial=joint(m,v,ordered(m,v))
	assert.deepEqual(v,before)
	assert.equal(trial.reconstructed,false)
	return trial.results[0]
}
const result=test([[[quarter,eighth],[quarter,eighth]],[[quarter]]])
assert(result.unique)
assert.equal(result.witnesses[0].ticks,'4')
assert.equal(test([[[quarter,eighth]],[[quarter]]]).witnesses.length,0)
const half={...note(8),hollow:true}
assert(!test([[[quarter,half]],[[quarter,half]]]).unique)
