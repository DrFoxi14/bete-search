'use strict'
const assert=require('node:assert/strict')
const {sampled}=require('./anchor-cycle')
const {candidates,apply}=require('./pen-flag-row-return')
let cases=0
for(const star of [false,true])for(const extended of [false,true])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:96,height:96,v:new Uint8Array(96*96)}
	const nodes=[],edges=[]
	const xy=i=>nodes[i].pixels[0]
	function node(x,y){
		x+=lean*Math.floor(y/5)
		for(let i=0;i<turn;i++)[x,y]=[95-y,x]
		const id=nodes.length
		nodes.push({id,x,y,pixels:[[x,y]],through:[],masses:[]})
		return id
	}
	function edge(a,b,line){
		if(reverse)[a,b]=[b,a]
		const e=sampled({id:edges.length,a,b,lineIds:[line],points:[xy(a),xy(b)]})
		for(const [x,y] of e.points)im.v[Math.round(y)*im.width+Math.round(x)]=255
		edges.push(e)
	}
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const base=node(39,31),tip=node(38,42),joint=extended?node(40,23):base
	const bend=node(49,12),end=node(60,22)
	edge(base,tip,0)
	if(extended)edge(base,joint,0)
	edge(joint,bend,0)
	edge(bend,end,1)
	const closing=edges.length
	edge(joint,end,2)
	const unexplained=[]
	function mark(a,b,rows,group){
		const id=unexplained.length
		unexplained.push({id,kind:'trăsătură',edges:[edges.length],staves:rows.length?[0]:[],
			touches:{strokes:group,heads:[],barlines:[],stems:[],beams:[],masses:[],rows}})
		edge(a,b,5)
	}
	let point
	if(star){
		point=node(38,71)
		for(const v of [node(33,74),node(39,64),node(46,70)])mark(point,v,[],[0,1,2])
	}else{
		const a=node(39,60)
		point=node(35,76)
		for(const [i,v] of [[3,a],[4,point]]){
			edge(v,node(18,i===3?60:76),i)
			edge(v,node(59,i===3?60:76),i)
		}
		mark(a,point,[[0,1],[0,2]],[0])
	}
	const s={id:0,staff:0,lineIds:[0],beams:[],heads:[0],dir:'jos',headPoint:xy(base),freePoint:xy(tip)}
	const h={id:0,staff:0,x:nodes[base].x,y:nodes[base].y,stems:[0],hollow:true}
	const r={frame:{d,n},staves:[{id:0,rows:[2,3,4].map(i=>({lineIds:[i]}))}],stems:[s],heads:[h],signals:[],beams:[],
		barlines:[node(6,42),node(78,42)].map(i=>({staves:[0],U:xy(i)[0]*d[0]+xy(i)[1]*d[1]})),symbols:[],
		links:{headStem:[{headId:0,stemId:0}]},unexplained}
	const input={relations:r,res:{graph:{nodes,edges,masses:[]},lines:[]}}
	const ps=candidates(input,im)
	assert.equal(ps.length,1)
	assert.equal(ps[0].point,point)
	const prior=structuredClone(input)
	edges[closing].lineIds=[]
	assert.deepEqual(candidates(input,im),[])
	edges[closing].lineIds=[2]
	unexplained[0].touches.stems.push(1)
	assert.deepEqual(candidates(input,im),[])
	unexplained[0].touches.stems.pop()
	const filled=structuredClone(im)
	for(const [x,y] of ps[0].paper)filled.v[Math.round(y)*im.width+Math.round(x)]=255
	assert.deepEqual(candidates(input,filled),[])
	apply(input,ps[0])
	assert.deepEqual(input.res,prior.res)
	assert.deepEqual(r.signals[0].prior.stem,prior.relations.stems[0])
	assert.equal(r.links.headStem[0].contact,'gap')
	assert.equal(r.heads[0].duration,null)
	assert.equal(s.dir,'sus')
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
