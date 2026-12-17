'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-clef-column')
const {sampled}=require('./anchor-cycle')
const {compare}=require('./score-header-review')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const shear of [-1,0,1])for(const reverse of [false,true]){
	const n=[-d[1],d[0]],nodes=[],edges=[],im={width:100,height:100,v:new Uint8Array(10000)}
	const point=(u,v)=>[50+u*d[0]+(v+shear*u)*n[0],50+u*d[1]+(v+shear*u)*n[1]]
	function node(p){
		const id=nodes.length
		nodes.push({id,x:p[0],y:p[1],pixels:[p],masses:[]})
		return id
	}
	function edge(from,to){
		const id=edges.length
		const points=reverse?[to,from]:[from,to]
		const e=sampled({id,a:node(points[0]),b:node(points[1]),points,lineIds:[id]})
		for(const [x,y] of e.points)im.v[Math.round(y)*100+Math.round(x)]=255
		edges.push(e)
	}
	edge(point(-9,-25),point(5,-16))
	edge(point(-4,19),point(8,27))
	edge(point(1,3),point(-2,-7))
	const symbols=[0,1].map(id=>({id,staff:id,kind:'cheie-do',edges:[id]}))
	const heads=[0,1].map(id=>{
		const [x,y]=point(id?21:0,4)
		return {id,x,y,staff:2,stems:[id]}
	})
	const s={id:0,staff:2,heads:[0],beams:[],lineIds:[2],headPoint:point(1,3),freePoint:point(-2,-7)}
	const r={frame:{d,n},symbols,heads,stems:[s],staves:[0,1,2].map(id=>({id})),signals:[],links:{headStem:[{headId:0,stemId:0}],accidentalHead:[]}}
	const input={relations:r,res:{graph:{nodes,edges},lines:[]}}
	const ps=candidates(input,im)
	assert.equal(ps.length,1)
	const second=symbols.pop()
	assert.deepEqual(candidates(input,im),[])
	symbols.push(second)
	s.beams.push(1)
	assert.deepEqual(candidates(input,im),[])
	s.beams.pop()
	r.signals.push({stems:[0,1]})
	assert.deepEqual(candidates(input,im),[])
	r.signals.pop()
	r.links.accidentalHead.push({head:0})
	assert.deepEqual(candidates(input,im),[])
	r.links.accidentalHead.pop()
	const x=heads[1].x,y=heads[1].y
	const [u,v]=point(-17,5)
	Object.assign(heads[1],{x:u,y:v})
	assert.deepEqual(candidates(input,im),[])
	Object.assign(heads[1],{x,y})
	apply(input,ps[0])
	assert.equal(r.symbols.at(-1).kind,'semn-antet')
	assert.equal(r.symbols.at(-1).duration,null)
	assert.deepEqual(r.signals.at(-1).prior.stems,[s])
	assert.deepEqual(candidates(input,im),[])
	cases++
}
function inventory(unit){
	const readings=[1n,2n].map(n=>{
		const ticks=String(BigInt(unit)*n)
		return [{kind:'stem',ref:4,onset:'0',ticks,choice:{ticks}}]
	})
	return {unit,sides:[{staff:1,bars:[0,1],readings,support:{uniform:[0,1],parallel:[0,1]}}]}
}
const before=inventory('9007199254740993'),after=inventory('16')
assert.deepEqual(compare(before,after,[]).intervals,[])
after.sides[0].support.uniform=[0]
const [diff]=compare(before,after,[]).intervals
assert.deepEqual(diff.changed,['uniform'])
assert.deepEqual(diff.uniqueAfterOnly,['uniform'])
after.sides[0].readings[0][0].onset='1'
assert.deepEqual(compare(before,after,[]).intervals[0].changed,['local','parallel','uniform'])
console.log({cases})
