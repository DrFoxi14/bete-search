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
