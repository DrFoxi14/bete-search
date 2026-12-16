'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-echo')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:80,height:80,v:new Uint8Array(6400)},nodes=[],edges=[],unexplained=[]
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const point=(x,y)=>{
		x+=lean*Math.floor(y/3)
		for(let i=0;i<turn;i++)[x,y]=[79-y,x]
		return [x,y]
	}
	const rows=[16,28,40,52,64].map((y,i)=>{
		const [x0,y0]=point(32,y)
		return {a:x0*n[0]+y0*n[1],b:0,lineIds:[i]}
	})
	function node(x,y){
		const p=point(x,y),id=nodes.length
		nodes.push({id,x:p[0],y:p[1],pixels:[p],through:[],masses:[]})
		return id
	}
	function edge(a,b,line){
		if(reverse)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[line??id+10],points:[a,b].map(i=>nodes[i].pixels[0])})
		for(const [x,y] of e.points)im.v[Math.round(y)*80+Math.round(x)]=255
		edges.push(e)
		if(line===undefined)unexplained.push({id,edges:[id],kind:'trăsătură',staves:[0]})
		return id
	}
	const f=node(24,40),neighbor=node(19,40)
	for(const [x,y] of [[22,36],[23,37],[26,37],[22,48]])edge(f,node(x,y))
	nodes[f].through.push([edge(f,neighbor,2),edge(f,node(32,40),2)])
	const rest={id:0,staff:0,kind:'pauză-optime',edges:[edge(neighbor,node(16,35),22),edge(neighbor,node(18,47),23),edge(neighbor,node(20,33),24)]}
	const base=node(41,32),first=node(42,40),joint=node(43,57),tip=node(41,62)
	const shaft=[edge(base,first,30),edge(first,joint,30),edge(joint,tip,30)]
	const turnBack=node(52,40),arc=edge(joint,turnBack,31)
	nodes[first].through.push(shaft.slice(0,2))
	nodes[joint].through.push(shaft.slice(1))
	edge(turnBack,node(60,40),2)
	edge(first,node(32,40),2)
	const center=node(43,16)
	const arms=[edge(center,node(40,12),32),edge(center,node(47,12),32),edge(center,node(41,20),32)]
	nodes[center].through.push([edge(center,node(36,16),0),edge(center,node(49,16),0)])
	function stroke(id,es,strokes){
		unexplained.push({id,kind:'trăsătură',edges:es,staves:[0],touches:{heads:[],barlines:[],stems:[],beams:[],masses:[],strokes}})
	}
	stroke(10,shaft,[10,11])
	stroke(11,[arc],[10,11])
	arms.forEach((e,i)=>stroke(12+i,[e],[12,13,14]))
	const r={frame:{d,n},staves:[{id:0,rows}],unexplained,heads:[],stems:[],beams:[],symbols:[rest],signals:[],links:{headStem:[]},
		barlines:[point(11,40),point(63,40)].map(([x,y])=>({U:x*d[0]+y*d[1],staves:[0]}))}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses:[]}}}
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(p=>p.form),['rest','note'])
	const old=structuredClone(input.res)
	edges[arms[0]].lineIds=[33]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['rest'])
	edges[arms[0]].lineIds=[32]
	nodes[joint].through=[]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['rest'])
	nodes[joint].through=[shaft.slice(1)]
	r.symbols=[]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['note'])
	r.symbols=[rest]
	for(const p of ps)apply(input,p)
	assert.deepEqual(input.res,old)
	assert.equal(r.symbols[1].duration,null)
	assert.equal(r.heads[0].duration,null)
	assert.equal(r.links.headStem[0].contact,'gap')
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
