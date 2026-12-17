'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-group-displacement')
const {project}=require('./score-dot-displacement')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((x,i)=>32+x*(u+lean*Math.floor(v/6))+n[i]*v*sign)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[]
	function node(u,v){
		const [x,y]=xy(u,v),id=nodes.length
		nodes.push({x,y,id,pixels:[[x,y]],through:[],degree:0})
		return id
	}
	function edge(a,b,line){
		if(sign<0)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[line],points:[nodes[a].pixels[0],nodes[b].pixels[0]]})
		for(const [x,y] of e.points)im.v[Math.round(y)*64+Math.round(x)]=255
		nodes[a].degree++
		nodes[b].degree++
		edges.push(e)
		return id
	}
	const root=node(0,6),tip=node(0,12)
	edge(node(0,-10),root,1)
	edge(root,tip,1)
	const a=edge(root,node(-5,6),2),b=edge(root,node(6,6),2)
	nodes[root].through.push([a,b])
	const [x,y]=xy(0,18)
	for(let i=-20;i<=20;i++){
		const [u,v]=xy(i,18)
		im.v[v*64+u]=1
	}
	const masses=[{id:0,x,y,runs:[[y,x,x]]}]
	const heads=[{id:0,x,y,staff:0,stems:[0]},...[-10,10].map((u,i)=>{
		const [x,y]=xy(u,6)
		return {id:i+1,x,y,staff:0,stems:[i+1]}
	})]
	const s={id:0,staff:0,heads:[0],beams:[1],lineIds:[1],headPoint:xy(0,12)}
	const rows=[-16,-12,-8,-4,0].map(v=>({a:32*(n[0]+n[1])+v*sign,b:0})).sort((a,b)=>a.a-b.a)
	const stroke={kind:'trăsătură',id:1,class:'linie-suplimentară',ledgerHeads:[0],edges:[b,a],touches:{stems:[0]}}
	const r={frame,heads,stems:[s],staves:[{id:0,rows}],beams:[{id:1,stems:[0,1,2]}],signals:[],unexplained:[stroke],links:{headStem:[{headId:0,stemId:0}]}}
	const input={res:{graph:{nodes,edges,masses}},relations:r}
	const read=()=>candidates(input,im)
	const claims=read()
	assert.equal(claims.length,1)
	const view=project(input,{claims})
	assert.equal(view.relations.heads[0].duration,null)
	assert.equal(view.relations.signals[0].kind,'semn-de-grup-ambiguu')
	assert.throws(()=>project(view,{claims}),/Stale/)
	r.beams[0].stems.pop()
	assert.equal(read().length,0)
	r.beams[0].stems.push(2)
	for(let i=-1;i<=1;i++)for(let j=12;j<=18;j++){
		const [u,v]=xy(i,j)
		im.v[v*64+u]=1
	}
	assert.equal(read().length,0)
	cases++
}
console.log({cases})
