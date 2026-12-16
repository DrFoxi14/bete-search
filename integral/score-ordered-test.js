'use strict'
const assert=require('node:assert/strict')
const {sequence}=require('./score-ordered')
const event=(lo,hi,ticks)=>({lo,hi,retained:[0],choices:[{ticks}]})
const m={vars:[event(2,3,'9007199254740993'),event(5,6,'2')]}
const side={ids:[1,0]},option={picks:[0,0],voices:[[1,0]],ticks:'9007199254740995'}
const test=()=>sequence(m,side,option)
assert.deepEqual(test().map(t=>[t.id,t.onset]),[[0,'0'],[1,'9007199254740993']])
assert.deepEqual(option.voices,[[1,0]])
assert.equal(sequence(m,side,{...option,voices:[[1],[0]]}),null)
assert.throws(()=>sequence(m,side,{...option,ticks:'0'}))
for(const lo of [3,2,1,NaN]){
	m.vars[1].lo=lo
	assert.equal(test(),null)
}
const {distinguish}=require('./score-distinguish')
assert.deepEqual(distinguish([{a:1},{a:1}]),[])
assert.deepEqual(distinguish([{a:1}]),[[]])
for(let subset=1;subset<256;subset++){
	const rows=Array.from({length:8},(_,i)=>({a:i&1,b:i&2,c:i&4})).filter((_,i)=>subset&(1<<i))
	const valid=[[],['a'],['b'],['c'],['a','b'],['a','c'],['b','c'],['a','b','c']].filter(keys=>
		new Set(rows.map(r=>keys.map(k=>r[k]).join())).size===rows.length)
	for(const [i,row] of rows.entries()){
		const tests=[[],['a'],['b'],['c'],['a','b'],['a','c'],['b','c'],['a','b','c']].filter(keys=>
			rows.filter(r=>keys.every(k=>r[k]===row[k])).length===1)
		assert.deepEqual(distinguish(rows,i).sort(),tests.filter(keys=>keys.length===tests[0].length).sort())
	}
	assert.deepEqual(distinguish(rows).sort(),valid.filter(keys=>keys.length===valid[0].length).sort())
}
