'use strict'
const assert=require('node:assert/strict')
const {sampled}=require('./anchor-cycle')
const {candidates,apply}=require('./pen-flag-polarity')
let cases=0
for(const split of [false,true])for(const tail of [false,true])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const base=node(32,12),port=node(41,12),joint=node(31,35),arm=node(58,38),tip=node(30,53)
	edge(base,joint,0)
	edge(joint,tip,0)
	edge(port,arm,1)
	edge(arm,joint,2)
	const start=split?node(33,22):base
	if(split){
		edges[0].a=reverse?joint:start
		edges[0].b=reverse?start:joint
		edges[0]=sampled({...edges[0],points:[xy(edges[0].a),xy(edges[0].b)]})
		for(const [x,y] of edges[0].points)im.v[Math.round(y)*im.width+Math.round(x)]=255
		edge(start,base,0)
		edge(start,base,5)
	}
	const point=tail?node(26,68):tip
	if(tail){
		edge(tip,point,3)
		edge(point,node(62,68),4)
	}
	const mass=sampled({points:[xy(base),xy(port)]})
	const runs=mass.points.map(([x,y])=>{
		im.v[y*im.width+x]=255
		return [y,x,x]
	})
	nodes[base].masses=[0]
	nodes[port].masses=[0]
	const masses=[{id:0,nodes:[base,port],runs}]
	const stem={id:0,staff:0,lineIds:[0],beams:[],heads:[0],dir:'jos',headPoint:xy(start),freePoint:xy(tip)}
	const head={id:0,staff:0,x:nodes[base].x,y:nodes[base].y,stems:[0],hollow:true}
	const r={staves:[{id:0,rows:[{lineIds:[2]},{lineIds:[4]}]}],stems:[stem],heads:[head],signals:[],beams:[],
		links:{headStem:[{headId:0,stemId:0}]},unexplained:[{id:0,kind:'trăsătură',edges:[2]}]}
	const input={relations:r,res:{graph:{nodes,edges,masses},lines:[]}}
	const ps=candidates(input,im)
	assert.equal(ps.length,1)
	assert.equal(ps[0].point,point)
	if(split)assert.equal(ps[0].join.length,2)
	const prior=structuredClone(input)
	r.staves[0].rows[0].lineIds=[]
	assert.deepEqual(candidates(input,im),[])
	r.staves[0].rows[0].lineIds=[2]
	r.signals.push({items:[{kind:'trăsătură',id:0}]})
	assert.deepEqual(candidates(input,im),[])
	r.signals.pop()
	const [x,y]=xy(port)
	im.v[y*im.width+x]=0
	assert.deepEqual(candidates(input,im),[])
	im.v[y*im.width+x]=255
	apply(input,ps[0])
	assert.deepEqual(r.signals[0].prior.stem,prior.relations.stems[0])
	assert.deepEqual(r.signals[0].prior.head,head)
	assert.deepEqual(input.res,prior.res)
	assert.deepEqual([r.heads[0].x,r.heads[0].y],xy(point))
	assert.equal(stem.dir,'sus')
	assert.equal(r.heads[0].duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
