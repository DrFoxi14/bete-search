'use strict'
const assert=require('assert/strict')
const {candidates,resolve,tree}=require('./detached')
assert(tree([{a:0,b:1},{a:1,b:2},{a:1,b:3},{a:1,b:4}]))
assert(!tree([{a:0,b:1},{a:1,b:2},{a:3,b:4},{a:4,b:3}]))
const s={line:1},h={id:1}
assert(resolve([{s,h},{s,h:{id:2}}]).every(t=>t.pending&&t.conflicts.includes('multiple-heads')))
assert(resolve([{s,h},{s:{line:2},h}]).every(t=>t.pending&&t.conflicts.includes('multiple-stems')))

// Synthetic staff graph. Turning the page and its staff frame together
// must preserve the proposed pair. An intervening event blocks it.
for(const turn of [false,true]){
	const point=(a,b)=>turn?[-b,a]:[a,b]
	const stroke=(id,rows)=>({id,edges:[id],lineIds:[id],kind:'trăsătură',staves:[0],
		touches:{strokes:[id],heads:[],barlines:[],stems:[],beams:[],masses:[],rows}})
	const r={frame:{d:point(1,0),n:point(0,1)},heads:[],barlines:[],beams:[],stems:[],
		staves:[{id:0,rows:[0,1,2,3,4].map(a=>({a,b:0,lineIds:[10+a]}))}],
		unexplained:[stroke(0,[[0,1],[0,2]]),stroke(1,[[0,4]])]}
	const graph={nodes:[1,1,1,3,1].map(degree=>({degree})),edges:[
		{a:0,b:1,lineIds:[0]},{a:2,b:3,lineIds:[1],points:[point(5,3),point(5,4)]},
		{a:3,b:4,lineIds:[14]}]}
	const input={relations:r,res:{graph,lines:[{id:0,points:[point(1,1),point(1,2)]}]}}
	const options=resolve(candidates(input))
	assert.equal(options.length,1)
	assert(!options[0].pending)
	assert.equal(options[0].contact,'unproven')
	const [x,y]=point(3,3)
	r.heads.push({x,y,staff:0})
	assert.deepEqual(candidates(input),[])
}
