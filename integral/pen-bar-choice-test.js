'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-bar-choice')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=([x,y])=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const coords=[8,15,22,29,36].flatMap(y=>[[20,y],[6,y],[34,y]]).map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],degree:0,masses:[],through:[]}))
	const edges=[],lines=[]
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],coords[b]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		nodes[a].degree++
		nodes[b].degree++
		if(!lines[k])lines[k]={id:k,points:[]}
		lines[k].points.push(...e.points)
	}
	const marks=[],rows=[]
	for(let i=0;i<4;i++)add(3*i,3*i+3,0)
	for(let i=0;i<5;i++){
		const site=i*3
		rows.push({lineIds:[i+1]})
		marks.push({site,row:'0/'+i,branches:[edges.length,edges.length+1]})
		add(site+1,site,i+1)
		add(site,site+2,i+1)
	}
	const proof={line:0,shafts:[0],tips:[0,12],edges:[0,1,2,3],marks}
	const dot={kind:'punct-ambiguu',items:[{kind:'masă',id:0}],heads:[0],stems:[0],dots:1}
	const input={res:{graph:{nodes,edges},lines},relations:{
		stems:[{id:0,staff:0,heads:[0],freePoint:coords[12],headPoint:coords[0],lineIds:[0],beams:[]}],
		staves:[{id:0,rows}],heads:[{id:0,staff:0,stems:[0],duration:null,hypothesis:true}],
		barlines:[{id:0,lineIds:[0],staves:[0],proof}],beams:[],beamGroups:[],signals:[dot],
		links:{headStem:[{headId:0,stemId:0}]}}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	const r=copy.relations
	assert.deepEqual(r.stems,[])
	assert.deepEqual(r.heads,[])
	assert.deepEqual(r.signals[0].items,dot.items)
	assert.deepEqual(r.signals[0].stems,[])
	assert.deepEqual(r.signals[1].prior.signals,[dot])
	assert.deepEqual(r.barlines,input.relations.barlines)
	assert.deepEqual(original,im.v)
	assert.deepEqual(candidates(copy,im),[])
	proof.marks=marks.slice(1,-1)
	assert.equal(candidates(input,im).length,1)
	proof.marks=[marks[1],marks[3]]
	assert.deepEqual(candidates(input,im),[])
	proof.marks=marks
	marks[1].row='0/3'
	marks[3].row='0/1'
	assert.equal(candidates(input,im).length,1)
	marks[2].row='0/3'
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({barChoices:cases})
