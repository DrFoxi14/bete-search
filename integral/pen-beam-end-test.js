'use strict'
const assert=require('node:assert/strict')
const {sampled}=require('./anchor-cycle')
const rest=require('./pen-rest-three-rows')
const beam=require('./pen-beam-end')
const {resolve}=require('./score-system')
for(const skew of [-1,0,1])for(let turn=0;turn<4;turn++){
	const width=160,im={width,height:width,v:new Uint8Array(width*width)}
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const point=(x,y)=>[80+x*d[0]+(y+skew*x)*n[0],80+x*d[1]+(y+skew*x)*n[1]]
	const nodes=[],edges=[],faces=[],unexplained=[]
	function node(x,y){
		const [u,v]=point(x,y),id=nodes.length
		nodes.push({x:u,y:v,id,pixels:[[u,v]],degree:0,through:[],masses:[]})
		return id
	}
	function edge(a,b,k){
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[k],points:[a,b].map(j=>[nodes[j].x,nodes[j].y])})
		for(const [x,y] of e.points)im.v[Math.round(y)*width+Math.round(x)]=1
		nodes[a].degree++
		nodes[b].degree++
		edges.push(e)
		unexplained.push({id,edges:[id],kind:'trăsătură'})
		return id
	}
	const rows=[0,1,2,3,4].map(i=>({lineIds:[i]}))
	const r={frame:{d,n},staves:[{id:0,rows}],barlines:[],signals:[],beams:[],heads:[],stems:[],symbols:[],unexplained,links:{headStem:[],beamStem:[]}}
	const input={res:{lines:[],graph:{nodes,edges,faces}},relations:r}
	const a=node(-8,-10),b=node(-6,0),c=node(-11,10),f=node(-4,-6)
	for(const [j,y,k] of [[a,-10,1],[b,0,2],[c,10,3]])nodes[j].through.push([edge(node(-20,y),j,k),edge(j,node(0,y),k)])
	nodes[f].through.push([edge(a,f,10),edge(f,node(0,-5),10)])
	nodes[b].through.push([edge(f,b,11),edge(b,c,11)])
	const found=rest.candidates(input,im)
	assert.equal(found.length,1)
	rows.reverse()
	assert.deepEqual(rest.candidates(input,im),[])
	rows.reverse()
	rest.apply(input,found[0])
	assert.deepEqual(rest.candidates(input,im),[])
	const [event]=resolve(input,true,true).vars
	assert.deepEqual(event.choices.map(o=>String(o.ticks)),['1','0'])
	const xy=i=>[nodes[i].x,nodes[i].y]
	const left=node(2,12),mid=node(14,9),right=node(24,12),base=node(35,12),tip=node(36,-4),mark=node(36,-9)
	const joint=node(33,14),fork=node(35,6),cross=node(35,0)
	const rim=[edge(base,joint,20),edge(base,joint,21)]
	faces.push({id:0,runs:[[1]],boundary:{edges:rim}})
	const link=edge(right,joint,22)
	nodes[right].through.push([edge(left,right,22),link])
	nodes[joint].through.push([link,edge(joint,node(34,16),22)])
	nodes[fork].through.push([edge(cross,fork,20),edge(fork,base,20)])
	const spur=edge(fork,node(29,6),23)
	edge(tip,cross,20)
	nodes[cross].through.push([edge(node(25,0),cross,2),edge(cross,node(45,0),2)])
	const u=node(32,-10),w=node(32,-6)
	const glyph=[edge(mark,u,24),edge(u,w,25),edge(w,mark,26)]
	faces.push({id:1,runs:[[1]],boundary:{edges:glyph}})
	const j=node(14,0),l=node(11,0),z=node(7,0),end=node(2,0)
	nodes[j].through.push([edge(j,mid,27),edge(j,node(14,-7),27)])
	nodes[j].through.push([edge(j,l,2),edge(j,node(23,0),2)])
	edge(l,z,28)
	edge(z,end,2)
	edge(end,left,29)
	for(const [id,p,q,k] of [[0,left,end,29],[1,mid,j,27],[2,right,cross,30],[3,tip,base,20],[4,u,mark,24]]){
		const [x,y]=xy(q)
		r.stems.push({id,staff:0,heads:[id],freePoint:xy(p),headPoint:xy(q),lineIds:[k],beams:[0,2].includes(id)?[0]:[],beamCount:[0,2].includes(id)?1:0})
		r.heads.push({id,staff:0,x,y,stems:[id],hollow:id===3})
	}
	r.beams.push({id:0,stems:[0,2],x1:nodes[left].x,y1:nodes[left].y,x2:nodes[right].x,y2:nodes[right].y})
	r.signals.push({kind:'punte-deschisă',stems:[0,1,2],near:[3,4]})
	for(const [id,list] of [[3,[spur]],[4,glyph]])r.signals.push({kind:'steag-ambiguu',stems:[id],heads:[id],items:list.map(i=>unexplained[i])})
	const proofs=beam.candidates(input,im)
	assert.equal(proofs.length,1)
	for(const face of faces){
		const runs=face.runs
		face.runs=[]
		assert.deepEqual(beam.candidates(input,im),[])
		face.runs=runs
	}
	beam.apply(input,proofs[0])
	const model=resolve(input,true,true)
	for(const s of [1,3]){
		const t=model.vars.find(t=>t.kind==='stem'&&t.ref===s)
		assert.deepEqual(t.retained.map(i=>t.choices[i].count),s===1?[0,1,2]:[1,2])
	}
}
