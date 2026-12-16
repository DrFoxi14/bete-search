'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-rest-junction')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const shape of ['hook','fork','return'])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	function row(k,ports){
		const y=16+k*12
		let last=edge(node(24,y),ports[0],k)
		for(const [i,v] of ports.entries()){
			const e=edge(v,ports[i+1]??node(54,y),k)
			nodes[v].through.push([last,e])
			last=e
		}
	}
	const a=node(36,28),b=node(39,40)
	if(shape==='hook'){
		row(2,[b])
		nodes[b].through.push([edge(node(43,32),b),edge(b,node(36,49))])
		edge(node(30,34),b)
	}else if(shape==='fork'){
		row(1,[a])
		row(2,[b])
		nodes[a].through.push([edge(node(33,33),a),edge(a,b)])
		edge(node(40,20),a)
		edge(b,node(35,47))
	}else{
		const c=node(47,40),f=node(42,46),z=node(39,52)
		row(1,[a])
		row(2,[b,c])
		row(3,[z])
		edge(node(43,19),a)
		edge(a,b)
		edge(b,f)
		edge(f,c)
		edge(f,z)
		edge(z,node(44,59))
	}
	const input={res:{lines:[],graph:{nodes,edges}},relations:{unexplained,staves:[{id:0,rows}],frame:{d,n},symbols:[],signals:[],barlines:[]}}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1,shape)
	assert.equal(proofs[0].form,shape)
	const first=unexplained[0]
	first.assignedStem=0
	assert.deepEqual(candidates(input,im),[])
	delete first.assignedStem
	const u=nodes[b].x*d[0]+nodes[b].y*d[1]
	input.relations.barlines.push({U:u,staves:[0]})
	assert.deepEqual(candidates(input,im),[])
	input.relations.barlines.pop()
	const [x,y]=nodes[b].pixels[0]
	im.v[y*80+x]=0
	assert.deepEqual(candidates(input,im),[])
	im.v[y*80+x]=255
	apply(input,proofs[0])
	assert.equal(input.relations.symbols[0].duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
