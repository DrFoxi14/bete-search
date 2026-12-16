'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-loop')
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
	const a=node(18,28),b=node(23,28),c=node(23,33),back=node(18,33),free=node(18,21)
	edge(a,free,10)
	edge(a,b,1)
	edge(b,node(29,28),1)
	edge(b,c,11)
	edge(c,back,11)
	edge(c,node(22,39),11)
	const center=node(47,16)
	const arms=[[41,16],[47,12],[53,16],[48,20]].map(([x,y])=>edge(center,node(x,y),32))
	const masses=[[a,back],[center]].map((ns,id)=>{
		const {x,y}=nodes[ns[0]]
		for(const v of ns)nodes[v].masses.push(id)
		return {id,x,y,nodes:ns,runs:ns.map(v=>[nodes[v].y,nodes[v].x,nodes[v].x])}
	})
	const base=node(47,31),anchor=node(47,40),joint=node(47,48),tip=node(47,55)
	const shaft=[edge(base,anchor,30),edge(anchor,joint,30),edge(joint,tip,30)]
	const elbow=node(54,40),arm=[edge(joint,elbow,31),edge(elbow,node(55,35),31)]
	nodes[anchor].through.push(shaft.slice(0,2),[edge(anchor,node(40,40),2),edge(anchor,elbow,2)])
	nodes[joint].through.push(shaft.slice(1))
	nodes[elbow].through.push(arm)
	function stroke(id,es,strokes){
		unexplained.push({id,kind:'trăsătură',edges:es,staves:[0],touches:{heads:[],barlines:[],stems:[],beams:[],masses:[],strokes}})
	}
	stroke(0,shaft,[0,1])
	stroke(1,arm,[0,1])
	arms.forEach((e,i)=>stroke(i+2,[e],[2,3,4,5]))
	const heads=[a,node(32,28)].map((v,id)=>({id,x:nodes[v].x,y:nodes[v].y,staff:0,stems:[id]}))
	const stems=[{id:0,staff:0,heads:[0],beams:[],headPoint:nodes[a].pixels[0],freePoint:nodes[free].pixels[0]},{id:1,staff:0,heads:[1],beams:[]}]
	const r={frame:{d,n},staves:[{id:0,rows}],unexplained,heads,stems,beams:[],symbols:[],signals:[],
		links:{headStem:heads.map(h=>({headId:h.id,stemId:h.id})),accidentalHead:[]},
		barlines:[point(11,28),point(62,28)].map(([x,y])=>({U:x*d[0]+y*d[1],staves:[0]}))}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses}}}
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(p=>p.form),['natural','note'])
	const old=structuredClone(input.res)
	masses[0].nodes=[a]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['note'])
	masses[0].nodes=[a,back]
	nodes[elbow].through=[]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['natural'])
	nodes[elbow].through=[arm]
	for(const p of ps)apply(input,p)
	assert.deepEqual(input.res,old)
	assert.equal(r.symbols[0].kind,'becar')
	assert.equal(r.links.accidentalHead[0].head,1)
	assert.equal(r.signals[0].prior.heads[0].id,0)
	assert.equal(r.heads.at(-1).duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
