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
const {fragments}=require('./score-triplets')
const marks=[{beam:1,staff:0,pixel:0,holes:0,neighbors:[],stems:[2,0,1]}]
const vars=[0,1,2].map(ref=>({kind:'stem',ref,staff:0,lo:ref,hi:ref,heads:[ref],retained:[0],choices:[{count:1,ticks:'4'}]}))
vars.push({kind:'beam',ref:1,retained:[1]})
const rows=[0,1,2].map(id=>({terms:[{id},{id:3,values:['0','-1']}]}))
const run=()=>fragments({vars},marks,rows)
const group=run()[0]
assert.equal(group.origin,null)
assert.deepEqual(group.ordinary.sequence.map(e=>e.onset),['0','12','24'])
assert.deepEqual(group.triplet.sequence.map(e=>e.onset),['0','8','16'])
for(const extra of [{pixel:0,beam:2},{pixel:1,beam:1}]){
	marks.push({...marks[0],...extra})
	assert.deepEqual(run(),[])
	marks.pop()
}
vars[3].retained.push(0)
assert.deepEqual(run(),[])
vars[3].retained.pop()
vars[0].hi=1
assert.deepEqual(run(),[])
vars[0].hi=0
vars[1].choices.push({count:2,ticks:'2'})
vars[1].retained.push(1)
assert.deepEqual(run(),[])
vars[1].retained=[]
assert.deepEqual(run(),[])
