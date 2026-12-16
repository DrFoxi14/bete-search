'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flat-ports')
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
	const tip=node(39,30),base=node(39,36),joint=node(39,40),u=node(42,41),v=node(42,42)
	edge(tip,base,20)
	edge(base,joint,20)
	edge(u,v,21)
	const masses=[[base,joint,u,v],[joint,u,v]].map((ns,id)=>{
		const {x,y}=nodes[ns[0]]
		for(const i of ns)nodes[i].masses.push(id)
		return {id,x,y,nodes:ns,runs:ns.map(i=>[nodes[i].y,nodes[i].x,nodes[i].x])}
	})
	const heads=[base,joint,node(53,42)].map((i,id)=>({id,x:nodes[i].x,y:nodes[i].y,staff:0,stems:[id===2?1:0]}))
	const stems=[{id:0,staff:0,heads:[0,1],beams:[],lineIds:[20],headPoint:point(39,36),freePoint:point(39,30)},
		{id:1,staff:0,heads:[2],beams:[]}]
	const links={headStem:heads.map(h=>({headId:h.id,stemId:h.stems[0]})),accidentalHead:[]}
	function rest(x){
		const center=node(x,40),es=[edge(center,node(x,35),30),edge(center,node(x,46),30),edge(center,node(x-4,36),31)]
		nodes[center].through.push(es.slice(0,2))
		return {center,es}
	}
	const a=rest(21),b=rest(30)
	const left=node(16,40)
	edge(node(14,40),left,2)
	edge(left,a.center,2)
	edge(a.center,b.center,2)
	edge(b.center,joint,2)
	const symbols=[{id:0,kind:'pauză-optime',edges:b.es,staff:0}]
	for(const ids of [a.es.slice(0,2),a.es.slice(2)])unexplained.push({id:unexplained.length,kind:'trăsătură',edges:ids,staves:[0],
		touches:{heads:[],barlines:[],stems:[],beams:[],masses:[]}})
	const boundary=x=>{const [a,b]=point(x,40);return {U:a*d[0]+b*d[1],staves:[0]}}
	const r={frame:{d,n},staves:[{id:0,rows}],unexplained,heads,stems,beams:[],symbols,signals:[],links,barlines:[boundary(15),boundary(59)]}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses}}}
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(p=>p.form),['flat','rest'])
	const old=structuredClone(input.res)
	masses[1].nodes=[joint]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['rest'])
	masses[1].nodes=[joint,u,v]
	r.barlines.push(boundary(48))
	assert.deepEqual(candidates(input,im).map(p=>p.form),['rest'])
	r.barlines.pop()
	nodes[a.center].through=[]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['flat'])
	nodes[a.center].through=[a.es.slice(0,2)]
	for(const p of ps)apply(input,p)
	assert.deepEqual(input.res,old)
	assert.deepEqual(links.accidentalHead.map(t=>t.head),[2])
	assert.equal(r.signals[0].prior.heads.length,2)
	assert.equal(r.symbols.at(-1).duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
