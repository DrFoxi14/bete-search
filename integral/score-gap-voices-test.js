'use strict'
const assert=require('node:assert/strict')
const {trial,continuation}=require('./score-gap-voices')
for(let turn=0;turn<4;turn++){
	const rot=(x,y)=>{
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [x,y]
	}
	const heads=[0,5,10].map((h,id)=>{
		const [x,y]=rot(0,h)
		return {id,x,y,stems:[id]}
	})
	const stems=heads.map(({id,x,y})=>({id,staff:id?1:0,heads:[id],x1:x,y1:y,x2:x,y2:y}))
	const r={frame:{d:rot(1,0),n:rot(0,1)},heads,stems,beams:[],staves:[1,9].map((a,id)=>({id,rows:[{a,b:0}]}))}
	const vars=stems.map(({id})=>({ref:id,kind:'stem',lo:0,hi:0,retained:[0,1],choices:[{ticks:'4'},{ticks:'8'}]}))
	const m={vars}
	const side=(staff,ids)=>({staff,events:ids,ids,options:[0,1].map(k=>({picks:ids.map(()=>k),voices:[ids]}))})
	const v={systems:[{bars:[0,1],sides:[2,3]},{bars:[2,3],sides:[0,1]}],sides:[side(0,[0]),side(1,[1,2]),side(0,[3]),side(1,[4])],
		timeline:{chains:[{ids:[0,1],links:[[0,1],[1,2],[2,3]]}]}}
	const chains=[{ids:[0,1],pending:[1],readings:[{id:0,result:{witnesses:[{ticks:'4'}]}}],
		witnesses:[{intervals:[{options:[0,0]},{options:[0,0]}]}]}]
	const original=structuredClone({r,m,v})
	const t=trial(r,m,v,1)
	assert.deepEqual(t.solutions.map(q=>q.ticks),['4','8'])
	assert.deepEqual(continuation(v,chains,t).indices,[0])
	assert.deepEqual({r,m,v},original)
	v.timeline.chains[0].links.splice(1,1)
	assert.equal(continuation(v,chains,t),null)
	vars[1].choices[0].unlinked=1
	assert.deepEqual(trial(r,m,v,1).solutions.map(q=>q.ticks),['8'])
	r.beams.push({stems:[0,1]})
	assert.equal(trial(r,m,v,1),undefined)
}
// A rest can share reading order with a simultaneous note on a different
// voice. Its inactive choice cannot be used to manufacture a complete voice.
{
	const r={frame:{d:[1,0],n:[0,1]},beams:[],staves:[0,1].map(id=>({id,rows:[{a:id*10,b:0}]})),
		symbols:[{id:0,source:'pen-gap-turn'}],heads:[],stems:[]}
	for(const [id,y] of [-1,5,11].entries()){
		r.heads.push({id,x:1,y,stems:[id]})
		r.stems.push({id,heads:[id],staff:id===2?1:0,x1:1,x2:1,y1:y,y2:y})
	}
	const vars=['8','4','8'].map((ticks,ref)=>({kind:'stem',ref,lo:1,hi:1,choices:[{ticks}],retained:[0]}))
	vars.push({kind:'rest',ref:0,lo:0,hi:0,choices:[{ticks:'4',reading:'rest'},{ticks:'0',reading:'unassigned'}],retained:[0,1]})
	const sides=[{staff:0,events:[0,1],ids:[0,1],options:[{picks:[0,0],voices:[[0,1]]}]},
		{staff:1,events:[2,3],ids:[2,3],options:[{picks:[0,0],voices:[[2,3]]},{picks:[0,1],voices:[[2]]}]}]
	const v={systems:[{bars:[0,1],sides:[0,1]}],sides}
	const run=()=>trial(r,{vars},v,0)
	assert.deepEqual(run().solutions.map(t=>t.ticks),['8'])
	assert.deepEqual(run().solutions[0].voices[1].map(t=>t.id),[3,1])
	vars[3].hi=1
	assert.deepEqual(run().solutions,[])
}
// A preceding flagged event may be attached only to its immediate
// successor. Keep the metrical reading whenever it balances too.
{
	const r={frame:{d:[1,0],n:[0,1]},beams:[],staves:[0,1].map(id=>({id,rows:[{a:id*10,b:0}]})),
		heads:[],stems:[],signals:[{source:'pen-fork-turn',flags:2,stems:[0],proof:{flags:[5,6],arc:{stem:1,target:1}}}]}
	const vars=[]
	for(const [id,y] of [-1,-1,5,11].entries()){
		r.heads.push({id,x:id,y,stems:[id]})
		r.stems.push({id,heads:[id],staff:id===3?1:0,x1:id,x2:id,y1:y,y2:y})
		vars.push({kind:'stem',ref:id,heads:[id],lo:id,hi:id,choices:id?[{ticks:'8'},{ticks:'10'}]:[{ticks:'2',flag:2}],retained:id?[0,1]:[0]})
	}
	const sides=[[0,1],[2,3]].map((ids,staff)=>({ids,staff,events:ids,options:(staff?[0,1]:[0]).map(k=>({picks:[k,k],voices:[ids]}))}))
	const run=()=>trial(r,{vars},{systems:[{bars:[0,1],sides:[0,1]}],sides},0).solutions
	assert.deepEqual(run().map(t=>[t.ticks,t.ornaments.length]),[['8',1],['10',0]])
	assert.equal(run()[0].ornaments[0].performedTicks,null)
	assert.deepEqual(run()[0].ornaments[0].unaccountedBranches,[])
	r.signals[0].flags=vars[0].choices[0].flag=1
	assert.deepEqual(run()[0].ornaments[0].unaccountedBranches,[6])
	r.signals[0].proof.arc.target=3
	assert.deepEqual(run().map(t=>t.ticks),['10'])
	delete r.signals[0].proof.arc
	assert.deepEqual(run().map(t=>t.ticks),['10'])
}
