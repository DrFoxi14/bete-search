'use strict'
const assert=require('node:assert/strict')
const {sampled}=require('./anchor-cycle')
const {candidates,apply}=require('./pen-exterior-sign')
let cases=0
for(const prefix of [false,true])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:96,height:96,v:new Uint8Array(96*96)}
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const pt=(x,y)=>{
		x+=lean*Math.floor(y/5)
		for(let i=0;i<turn;i++)[x,y]=[95-y,x]
		return [x,y]
	}
	const nodes=[],edges=[],masses=[]
	const xy=i=>nodes[i].pixels[0]
	const node=(x,y)=>{
		const p=pt(x,y),id=nodes.length
		nodes.push({id,x:p[0],y:p[1],pixels:[p],masses:[]})
		return id
	}
	function edge(a,b){
		if(reverse)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[id],points:[xy(a),xy(b)]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*im.width+Math.round(x)]=255
	}
	const a=node(30,prefix?16:77),f=node(27,prefix?5:89)
	edge(a,f)
	const [x,y]=pt(33,prefix?16:71)
	if(prefix){
		const b=node(36,16)
		edge(b,node(30,22))
		const runs=[]
		for(let i=30;i<=36;i++){
			const [u,v]=pt(i,16)
			runs.push([v,u,u])
			im.v[v*im.width+u]=255
		}
		nodes[a].masses=nodes[b].masses=[0]
		masses.push({id:0,nodes:[a,b],x,y,runs,holes:0})
	}else{
		const j=node(30,70),k=node(42,72)
		edge(j,a)
		edge(j,k)
		edge(k,a)
		edge(j,node(24,74))
	}
	const rows=[27,36,45,54,63].map(v=>{
		const [x,y]=pt(25,v)
		return {a:n[0]*x+n[1]*y,b:0}
	})
	const head={id:0,x,y,staff:0,hollow:!prefix,stems:[0],pos:prefix?-2.5:2.5}
	const stem={id:0,heads:[0],staff:0,beams:[],lineIds:[0],headPoint:xy(a),freePoint:xy(f)}
	const [u,v]=pt(65,17)
	const target={id:1,staff:0,x:u,y:v,stems:[1],pos:-2.5}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[head,target],stems:[stem],
		links:{headStem:[{headId:0,stemId:0}],accidentalHead:[]},signals:[],beams:[],barlines:[],symbols:[]}
	const input={relations,res:{lines:[],graph:{nodes,edges,masses}}}
	const cycles=require('./pen-exterior-cycles')
	assert.deepEqual(cycles.candidates(input,im),[])
	if(prefix){
		const trial=structuredClone(input)
		const c=node(24,12),b=masses[0].nodes[1]
		edge(a,c)
		edge(c,b)
		assert.deepEqual(cycles.candidates(input,im),[])
		edge(a,node(36,9))
		edge(nodes.length-1,b)
		const [candidate]=cycles.candidates(input,im)
		assert.equal(candidate.rank,2)
		const copy=structuredClone(input)
		cycles.apply(copy,candidate)
		assert.deepEqual(copy.relations.signals[0].prior.heads,[head])
		assert.deepEqual(copy.relations.signals[0].prior.stems,[stem])
		assert.deepEqual(cycles.candidates(copy,im),[])
		edges.length=trial.res.graph.edges.length
		nodes.length=trial.res.graph.nodes.length
	}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const proof=proofs[0]
	assert.equal(proof.form,prefix?'prefix':'loop')
	stem.beams.push(2)
	assert.deepEqual(candidates(input,im),[])
	stem.beams.pop()
	if(prefix){
		target.pos=-3
		assert.deepEqual(candidates(input,im),[])
		target.pos=-2.5
		relations.barlines.push({U:(x*d[0]+y*d[1]+u*d[0]+v*d[1])/2,staves:[0]})
		assert.deepEqual(candidates(input,im),[])
		relations.barlines.pop()
	}else{
		const e=edges.pop()
		assert.deepEqual(candidates(input,im),[])
		edges.push(e)
	}
	const [i,j]=xy(f)
	im.v[j*im.width+i]=0
	assert.deepEqual(candidates(input,im),[])
	im.v[j*im.width+i]=255
	apply(input,proof)
	assert.deepEqual(relations.signals[0].prior.stems,[stem])
	assert.deepEqual(relations.signals[0].prior.heads,[head])
	assert.equal(relations.symbols[0].duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
