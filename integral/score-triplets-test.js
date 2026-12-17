'use strict'
const assert=require('node:assert/strict')
const {holes,islands}=require('./ink-forks')
const {assignments,timeline}=require('./score-triplets')
const events=[1,2,3,4,5,6].map(id=>({id,ticks:'1'}))
const a={pixel:0,events:[1,2,3]},b={pixel:1,events:[4,5,6]}
assert.equal(assignments([[a],[b]]).length,4)
assert.equal(assignments([[a],[{...b,pixel:0}]]).length,3)
assert.equal(assignments([[a],[{...b,events:[3,4,5]}]]).length,3)
assert.deepEqual(timeline(events,[a]).sequence.map(q=>q.onset),['0','2','4','6','9','12'])
assert.equal(timeline(events,[]).ticks,'18')
assert.equal(timeline(events,[a,b]).ticks,'12')
assert.equal(timeline([{id:1,ticks:'9007199254740993'}],[a]).ticks,'18014398509481986')
assert.equal(holes([0,1,2,3,5,6,7,8],3),1)
assert.equal(holes([0,1,2,3,5,6,7],3),1)
assert.equal(holes([0,1,2,3,5,6,8],3),0)
for(const flip of [false,true]){
	const im={width:7,height:7,v:new Uint8Array(49)}
	const index=(x,y)=>flip?6-y+x*7:x+y*7
	const frame=flip?{d:[0,1],n:[-1,0]}:{d:[1,0],n:[0,1]}
	for(const y of [0,3,6])for(let x=0;x<=4;x++)im.v[index(x,y)]=255
	for(let y=1;y<6;y++)im.v[index(5,y)]=255
	for(const y of [1,5])im.v[index(6,y)]=255
	const read=()=>islands(im,frame,[()=>true])[0].cuts
	assert(read().some(t=>t.before===3&&t.after===1))
	assert(read().some(t=>t.after===2&&t.before===1))
	for(let x=0;x<=4;x++)im.v[index(x,3)]=0
	assert(!read().some(t=>t.before===3&&t.after===1))
}
