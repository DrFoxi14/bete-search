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
const {across}=require('./score-bar-branch')
const proposal={kind:'stem',choices:[quarter,{...note(2,0,0,1),unlinked:1}]}
assert(!covers(proposal,0)&&covers(proposal,1))
assert(covers(proposal,0,true)&&!covers(proposal,1,true))
for(const d of [[1,0],[0,1],[-1,0]]){
	const stems=[1,4,0].map((x,id)=>({id,staff:0,freePoint:d.map(t=>t*x),beams:[],alternatives:[{source:'grindă pe linie'}]}))
	const r={frame:{d},stems,barlines:[{id:7,U:2,staves:[0]}],signals:[{kind:'grindă-ambiguă',stroke:0,stems:[0,1]}]}
	assert.deepEqual(across(r).map(t=>t.stem),[0,1])
	assert.deepEqual(across({...r,barlines:[]}),[])
	r.signals[0].stems.push(2)
	assert.deepEqual(across(r).map(t=>t.stem),[1])
	stems[2].staff=1
	assert.deepEqual(across(r),[])
}
const mismatch=test([[[quarter,eighth]],[[quarter]]])
assert.equal(mismatch.review.length,1)
assert.equal(mismatch.review[0].staff,0)
assert.deepEqual(mismatch.review[0].deltas,['2'])
assert.deepEqual(result.review,[])
assert.deepEqual(test([[[quarter,eighth],[quarter,eighth]],[[half]]]).review,[])
// Three stems can already span four beats when the middle head is open.
const four=[[quarter],[quarter],[quarter],[quarter]]
const three=test([[[quarter],[quarter,half],[quarter]],four])
assert(three.unique)
assert.equal(three.witnesses[0].ticks,'16')
assert.deepEqual(three.witnesses[0].parts[0].readings[0].events.map(e=>e.ticks),['4','8','4'])
const short=test([[[quarter],[quarter],[quarter]],four])
assert.equal(short.witnesses.length,0)
assert.deepEqual(short.review,[])
// An isolated loop can be silent or musical. Equal totals need not
// distinguish these cases, and ordinary missing anchors stay required.
const silent={...note(0),reading:'unassigned',interstaff:true}
const optional=[[quarter],[half,silent]]
assert(test([optional,[[quarter]]]).unique)
assert(test([optional,[[half],[quarter]]]).unique)
assert(!test([optional,[[quarter],[half,silent]]]).unique)
assert(!test([[[quarter],[half,{...silent,interstaff:false}]],[[quarter]]]).unique)
{
	const {singleTracks}=require('./score-joint-reading')
	const tracks=[{take:1},{take:0},{take:2},{take:1,omitStem:0},{take:1,acrossPaper:[0]}]
	const stems=[{count:1},{count:2,unlinked:1},{flagRun:0},{detachedRun:0}]
	const m={vars:[{kind:'beam',choices:tracks},{kind:'stem',choices:stems}]}
	for(const i of tracks.keys())for(const j of stems.keys()){
		const s={ids:[1,0],options:[{picks:[j,i]}]}
		assert.equal(singleTracks(m,s,0),i===0&&j===0)
	}
}
