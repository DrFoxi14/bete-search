'use strict'
const assert=require('node:assert/strict')
const {through}=require('./ink-through')
const {witnesses}=require('./pen-triple')
for(const flip of [false,true]){
	const im={width:21,height:21,v:new Uint8Array(441)}
	const xy=(x,y)=>flip?[20-y,x]:[x,y]
	const index=(x,y)=>xy(x,y)[0]+21*xy(x,y)[1]
	const frame=flip?{d:[0,1],n:[-1,0]}:{d:[1,0],n:[0,1]}
	const off=flip?-20:0
	const points=[]
	for(let x=0;x<=20;x++){
		im.v[index(x,8)]=1
		points.push(xy(x,8))
	}
	for(let x=5;x<=13;x++)for(const y of [4,12])im.v[index(x,y)]=1
	for(let y=4;y<=12;y++)im.v[index(11,y)]=1
	// Only the upper arm continues beyond the meeting point.
	for(let x=12;x<=13;x++)im.v[index(x,12)]=0
	const read=()=>through(im,frame,2,18,()=>off,()=>off+15)
	const r={frame,staves:[{id:0,rows:[{a:off+8,b:0,lineIds:[0]},{a:off+15,b:0,lineIds:[]}]}],
		stems:[2,9,18].map((x,id)=>({id,staff:0,heads:[id],beams:[1],headPoint:xy(x,16),freePoint:xy(x,20)})),
		beams:[{id:1,stems:[0,1,2]}]}
	const lines=[{id:0,points}]
	const copy=im.v.slice()
	assert(read().some(t=>t.arms.includes(index(5,4))&&t.arms.includes(index(5,12))))
	const hits=witnesses(r,im,lines)
	assert.equal(hits.length,1)
	assert.deepEqual(hits[0].arms,[index(5,4),index(5,12)])
	assert.deepEqual(im.v,copy)
	assert.deepEqual(witnesses(r,im,[]),[])
	assert.deepEqual(witnesses(r,im,[{id:0,points:points.slice(0,6)}]),[])
	im.v[index(3,8)]=0
	assert.deepEqual(read(),[])
	im.v[index(3,8)]=1
	for(let y=0;y<4;y++)im.v[index(7,y)]=1
	assert.deepEqual(read(),[])
}
const {context}=require('./pen-triple')
const mark={lo:3,hi:6,top:2,bottom:7}
const left={lo:-2,hi:1,top:3,bottom:5,k:1},right={lo:8,hi:12,top:6,bottom:9,k:2}
assert.deepEqual(context(mark,[left,right],0,10),[1,2])
assert.deepEqual(context(mark,[left],0,10),[])
assert.deepEqual(context(mark,[{...left,top:1,bottom:7}],0,10),[1])
assert.deepEqual(context(mark,[{...left,hi:11}],0,10),[])
