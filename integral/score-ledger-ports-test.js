'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-ledger-ports')
const {path}=require('./ink-port-path')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
	const n=[-d[1],d[0]],frame={d,n},width=61
	const im={width,height:width,v:new Uint8Array(width*width)}
	const xy=([u,v])=>d.map((x,i)=>30+x*u+n[i]*v)
	const index=([x,y])=>x+y*width
	const mark=p=>{im.v[index(p)]=1}
	const origin=30*(n[0]+n[1]),centre=30*(d[0]+d[1])
	const staff=(id,y)=>({id,U0:centre-20,U1:centre+20,rows:[0,1,2,3,4].map(i=>({a:origin+y+2*i,b:0,lineIds:[]}))})
	const staves=[staff(0,-24),staff(1,0)]
	const nodes=[],edges=[],lines=[]
	function node(u,v,masses=[]){
		const [x,y]=xy([u,v]),id=nodes.length
		nodes.push({id,x,y,masses,pixels:[[x,y]],through:[]})
		return id
	}
	function edge(a,b,line){
		const id=edges.length,A=nodes[a],B=nodes[b],points=[]
		const length=Math.max(Math.abs(A.x-B.x),Math.abs(A.y-B.y))
		for(let i=0;i<=length;i++)points.push([A.x+(B.x-A.x)*i/length,A.y+(B.y-A.y)*i/length])
		points.forEach(mark)
		edges.push({id,a,b,lineIds:[line],points})
		if(!lines[line])lines[line]={id:line,points:[]}
		lines[line].points.push(...points)
		return id
	}
	const [x,y]=xy([0,-10]),runs=[]
	for(let j=y-2;j<=y+2;j++){
		runs.push([j,x-2,x+2])
		for(let i=x-2;i<=x+2;i++)mark([i,j])
	}
	const mass={id:0,x,y,runs,through:[],lobes:[{x,y}],holes:0}
	const left=edge(node(-8,-10),node(-2,-10,[0]),0)
	const right=edge(node(2,-10,[0]),node(8,-10),0)
	mass.through.push([left,right])
	const head={id:5,staff:1,x,y,stems:[9]},shaft={id:9,heads:[5],staff:1,lineIds:[1],freePoint:xy([0,5])}
	const stroke=(id,es)=>({id,edges:es,kind:'trăsătură',touches:{heads:[5],stems:[],beams:[],barlines:[],rows:[]}})
	const input={res:{graph:{nodes,edges,masses:[mass]},lines},relations:{frame,heads:[head],stems:[shaft],staves,
		signals:[],symbols:[],unexplained:[stroke(7,[left,right])]}}
	const trial=review(input,im)
	assert.equal(trial.claims.length,1)
	assert.deepEqual(trial.groups[0].staffChoices,[1,0])
	assert.equal(trial.groups[0].position,null)
	assert.deepEqual(project(input,trial).relations.unexplained[0].ledgerHeads,[5])
	assert.equal(input.relations.unexplained[0].class,undefined)
	for(const u of [-5,0,5]){
		im.v[index(xy([u,-10]))]=0
		assert.equal(review(input,im).claims.length,0)
		mark(xy([u,-10]))
	}
	const arm=require('./score-ledger-arm')
	const previous={ledgerCore:{claims:[]},ledgerPorts:{claims:[]}}
	const one=()=>arm.review(input,im,previous).claims
	head.pos=-3
	assert.equal(one().length,0)
	input.relations.unexplained=[stroke(7,[left])]
	assert.equal(one().length,1)
	assert.equal(one()[0].position,null)
	previous.ledgerCore.claims.push({head:5})
	assert.equal(one().length,0)
	previous.ledgerCore.claims.pop()
	head.pos=-2.5
	assert.equal(one().length,0)
	delete head.pos
	assert.equal(one().length,0)
	const arc=[xy([-8,-10]),xy([-2,-10])]
	im.v[index(xy([-5,-10]))]=0
	assert.equal(path(im,frame,arc,...arc),null)
	mark(xy([-5,-10]))
	const v=node(0,-5),l=edge(node(-8,-5),v,2),r=edge(v,node(8,-5),2)
	edge(node(0,-8),v,1)
	edge(v,node(0,5),1)
	nodes[v].through.push([l,r])
	const cross=stroke(8,[l,r])
	cross.touches.heads=[]
	cross.touches.stems=[9]
	cross.stemContacts=[{stem:9,at:'corp'}]
	input.relations.unexplained=[cross]
	const second={id:6,staff:1,stems:[9],x:xy([0,3])[0],y:xy([0,3])[1]}
	input.relations.heads.push(second)
	shaft.heads.push(6)
	assert.equal(review(input,im).claims[0].head,5)
	;[second.x,second.y]=xy([0,-8])
	assert.equal(review(input,im).claims.length,0)
}
