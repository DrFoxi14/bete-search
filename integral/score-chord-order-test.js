'use strict'
const assert=require('node:assert/strict')
const {solve,order,review}=require('./score-chord-order')
let checked=0
function verify(domains){
	const all=[]
	function walk(xs){
		if(xs.length===domains.length){all.push(xs);return}
		for(const v of domains[xs.length])if(!xs.length||xs.at(-1)<v)walk([...xs,v])
	}
	walk([])
	const q=solve(domains)
	assert.equal(q.conflict,!all.length)
	checked++
	if(!all.length)return
	const unique=xs=>[...new Set(xs)].sort((a,b)=>a-b)
	assert.deepEqual(q.values,domains.map((_,i)=>unique(all.map(t=>t[i]))))
	assert.equal(q.pairs.length,domains.length*(domains.length-1)/2)
	for(const {i,j,deltas} of q.pairs)
		assert.deepEqual(deltas,unique(all.map(t=>t[j]-t[i])))
}
const sets=Array.from({length:16},(_,mask)=>[-1,0,1,2].filter((_,i)=>mask&(1<<i)))
for(const a of sets)for(const b of sets)for(const c of sets)verify([a,b,c])
verify([[0,1,2],[1,2,3],[2,4],[4,5,6],[5,7]])
const frame={d:[1,0],n:[0,1]},rows=[{a:0,b:0},{a:1,b:0.2}]
const a={id:0,x:0,y:0,staff:0,stems:[0]},b={...a,id:1,x:1,y:1}
assert.equal(order(a,b,rows,frame),-1)
assert.equal(order(b,a,rows,frame),1)
assert.equal(order(a,{...b,x:10},rows,frame),0)
const r={heads:[b,a],stems:[{id:0,heads:[0,1]}],staves:[{id:0,rows}],frame}
const pos={heads:[0,1].map(head=>({head,staff:0,indices:[0,1]}))}
assert.deepEqual(review(r,pos).groups[0].values,[[0],[1]])
assert.deepEqual(pos.heads[0].indices,[0,1])
b.stems=[]
assert.deepEqual(review(r,pos).groups,[])
console.log({checked})
