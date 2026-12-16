'use strict'
const assert=require('node:assert/strict')
const {carriers,gap}=require('./pen-bridge')
const {groups}=require('./score-bridges')

function scene(turn,slope,width,holes){
	const size=96,v=new Uint8Array(size*size)
	const point=(x,y)=>{
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const ink=(x,y)=>{
		for(let i=-width;i<=width;i++)for(let j=-width;j<=width;j++){
			const [u,w]=point(x+i,y+j)
			v[u+size*w]=1
		}
	}
	const y=x=>Math.round(30+slope*(x-15)/50)
	const nodes=[],edges=[],stems=[],heads=[]
	for(const [id,x] of [15,75].entries()){
		const top=y(x)
		for(let j=top;j<=74;j++)ink(x,j)
		const freePoint=point(x,top)
		nodes.push({id,x:freePoint[0],y:freePoint[1],degree:id?1:2})
		edges.push({a:id,b:id+2,lineIds:[id]})
		stems.push({id,lineIds:[id],freePoint,headPoint:point(x,74),heads:[id],staff:0,beams:[]})
		heads.push({id,stems:[id],hollow:false})
	}
	const points=[]
	for(let x=15;x<=75;x++){
		if(!holes.includes(x))ink(x,y(x))
		if(x<=65)points.push(point(x,y(x)))
	}
	const [x,y0]=point(0,0),[a,b]=point(1,0)
	edges.push({a:0,b:4,lineIds:[2]})
	const r={frame:{d:[a-x,b-y0]},stems,heads,beams:[],symbols:[],signals:[{kind:'punte-deschisă',stems:[0,1]}]}
	const ctx={r,g:{edges,nodes},free:i=>i===2,rows:new Map(),raw:new Map([[2,{id:2,points}]])}
	return {ctx,im:{width:size,height:size,v}}
}
let tested=0
for(let turn=0;turn<4;turn++)for(const slope of [-10,0,10])for(const width of [0,1]){
	const {ctx,im}=scene(turn,slope,width,[68,69,70])
	const [proof]=carriers(ctx,im)
	assert(proof)
	assert.equal(proof.holes[0],null)
	assert(proof.holes[1])
	ctx.g.nodes[1].degree++
	assert.deepEqual(carriers(ctx,im),[])
	ctx.g.nodes[1].degree--
	ctx.r.signals[0].stems.reverse()
	ctx.raw.get(2).points.reverse()
	assert.deepEqual(carriers(ctx,im),[proof])
	ctx.rows.set(2,'0/0')
	assert.deepEqual(carriers(ctx,im),[])
	tested++
}
const im={width:7,height:1,v:Uint8Array.of(1,0,1,1,0,1,1)}
assert.equal(gap([0,0],[6,0],im),undefined)
const {ctx}=scene(0,0,1,[])
const events=ctx.r.stems.map(s=>({stem:s.id,options:[{count:0,d:0,hollow:false,revise:[],flag:0}]}))
const [group]=groups(ctx.r,events)
assert.deepEqual(group.witnesses.map(w=>w.slice(1).join()).sort(),['0,0','1,1'])
ctx.r.signals.push({...ctx.r.signals[0]})
assert.deepEqual(groups(ctx.r,events),[])
console.log({tested})
