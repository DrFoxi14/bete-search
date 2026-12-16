'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-voices')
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
	const f=node(24,40)
	const ports=[edge(f,node(17,34)),edge(f,node(25,33)),edge(f,node(22,48))]
	nodes[f].through.push([edge(f,node(15,40),2),edge(f,node(32,40),2)])
	const base=node(41,32),first=node(42,40),second=node(42,52),joint=node(43,57),tip=node(41,62)
	const shaft=[edge(base,first,30),edge(first,second,30),edge(second,joint,30),edge(joint,tip,30)]
	const turnBack=node(52,52),arc=edge(joint,turnBack,31),back=edge(turnBack,node(53,45),31)
	nodes[joint].through.push(shaft.slice(2))
	nodes[turnBack].through.push([arc,back])
	edge(turnBack,node(60,52),3)
	edge(first,node(32,40),2)
	edge(second,node(30,52),3)
	const mass=point(43,21)
	im.v[mass[1]*im.width+mass[0]]=255
	const masses=[{id:0,x:mass[0],y:mass[1],nodes:[],runs:[[mass[1],mass[0],mass[0]]]}]
	const touches={heads:[],barlines:[],stems:[],beams:[]}
	unexplained.push({id:9,kind:'trăsătură',edges:shaft,lineIds:[30],class:'candidat-tijă',staves:[0],touches:structuredClone(touches)})
	unexplained.push({id:0,kind:'masă',staves:[0],touches:structuredClone(touches)})
	const r={frame:{d,n},staves:[{id:0,rows}],unexplained,heads:[],stems:[],beams:[],symbols:[],signals:[],links:{headStem:[]},
		barlines:[point(11,40),point(63,40)].map(([x,y])=>({U:x*d[0]+y*d[1],staves:[0]}))}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses}}}
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(p=>p.form),['rest','note'])
	const old=structuredClone(input.res)
	edges[ports[1]].lineIds=edges[ports[0]].lineIds
	assert.deepEqual(candidates(input,im).map(p=>p.form),['note'])
	edges[ports[1]].lineIds=old.graph.edges[ports[1]].lineIds
	nodes[turnBack].through=[]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['rest'])
	nodes[turnBack].through=[[arc,back]]
	im.v[mass[1]*im.width+mass[0]]=0
	assert.deepEqual(candidates(input,im).map(p=>p.form),['rest'])
	im.v[mass[1]*im.width+mass[0]]=255
	for(const p of ps)apply(input,p)
	assert.deepEqual(input.res,old)
	assert.equal(r.symbols[0].duration,null)
	assert.equal(r.heads[0].duration,null)
	assert.equal(r.links.headStem[0].contact,'gap')
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
