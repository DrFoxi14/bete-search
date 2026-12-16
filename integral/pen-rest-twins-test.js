'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-rest-twins')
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

		return id
	}
	function stroke(...ids){
		unexplained.push({id:unexplained.length,kind:'trăsătură',edges:ids,staves:[0],
			touches:{heads:[],barlines:[],stems:[],beams:[],masses:[]}})
	}
	function rest(x){
		const w=node(x,40),v=node(x+4,40)
		const arms=[edge(v,node(x+5,35),10),edge(v,node(x+2,46),10)]
		nodes[v].through.push(arms)
		stroke(...arms)
		stroke(edge(w,node(x-2,36),11))
		edge(w,v,2)
		return {w,v}
	}
	const a=rest(21),b=rest(30),cross=node(42,40),tip=node(42,34)
	edge(node(16,40),a.w,2)
	const contact=edge(a.v,b.w,2)
	nodes[cross].through.push([edge(b.v,cross,2),edge(cross,node(58,40),2)],
		[edge(tip,cross,20),edge(cross,node(42,49),20)])
	const start=node(47,28),joint=node(51,28),end=node(53,34)
	edge(node(35,28),start,1)
	nodes[joint].through.push([edge(start,joint,30),edge(joint,node(60,28),1)])
	stroke(edge(joint,end,30))
	stroke(edge(end,node(52,37),30))
	stroke(edge(end,node(55,36),30))
	const heads=[{id:0,staff:0,x:42,y:49}]
	const stems=[{id:0,staff:0,heads:[0],beams:[],freePoint:nodes[tip].pixels[0],lineIds:[20]}]
	const r={frame:{d,n},staves:[{id:0,rows}],unexplained,heads,stems,beams:[],symbols:[],signals:[],
		barlines:[point(15,40),point(63,40)].map(([x,y])=>({U:x*d[0]+y*d[1],staves:[0]}))}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses:[]}}}
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(p=>p.form),['rest','rest','flag'])
	const old=structuredClone(input.res)
	edges[contact].lineIds=[3]
	assert.deepEqual(candidates(input,im),[])
	edges[contact].lineIds=[2]
	stems[0].beams=[1]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['rest','rest'])
	stems[0].beams=[]
	for(const p of ps)apply(input,p)
	assert.deepEqual(input.res,old)
	assert.deepEqual(r.symbols.map(t=>t.duration),[null,null])
	assert.deepEqual(r.signals.at(-1).stems,[0])
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
