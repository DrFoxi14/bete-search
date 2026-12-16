'use strict'
const assert=require('node:assert/strict')
const {context}=require('./pen-note-context')
const {review,residuals}=require('./score-note-context')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
	const n=[-d[1],d[0]],p=(x,y)=>[x*d[0]+y*n[0],x*d[1]+y*n[1]]
	const point=(a,b)=>{const [x,y]=p(a,b);return {x,y}}
	const head=(id,u)=>({id,staff:0,stems:[id],...point(u,6)})
	const graph={nodes:[0,1].map(()=>({degree:1,masses:[]})),masses:[point(11,6)],edges:[
		{a:0,b:1,points:[p(9,7),p(12,7)]},{points:[p(7,6),p(8,5)]}]}
	const r={frame:{d,n},staves:[{id:0,rows:[0,1,2,3,4].map(a=>({a,b:0}))}],
		heads:[head(0,3),head(1,10)],stems:[0,1].map(id=>({id,staff:0,heads:[id],beams:[]})),
		links:{headStem:[0,1].map(id=>({headId:id,stemId:id})),accidentalHead:[]},
		barlines:[{id:0,U:1,staves:[0]}],beams:[],symbols:[{id:2,kind:'bemol',staff:0,edges:[1]}],
		signals:[{kind:'punct-ambiguu',items:[{kind:'masă',id:0}],heads:[1]}],
		unexplained:[{id:4,kind:'trăsătură',edges:[0],lineIds:[]}]}
	const input={relations:r,res:{graph}},before=structuredClone(input)
	const c=context(input)
	assert.deepEqual(input,before)
	assert.equal(c.signs[0].priority,1)
	assert.equal(c.lines[0].priority,1)
	assert.deepEqual(c.heads[1].after,[0])
	const v={systems:[{bars:[0,1],sides:[0,1,2]}],sides:[0,1,2].map(staff=>({staff,ids:[],events:staff?[]:[0],options:[{voices:[[],[]],picks:[],ticks:staff?'4':'3'}]}))}
	const check=()=>review(input,[{stem:1,options:[]}],{vars:[{kind:'stem',ref:1}]},v).intervals[0].requests
	assert.deepEqual(check(),[{staff:0,ticks:'4',stems:[1],witness:[0,0],mono:[],inspect:[1]}])
	v.sides[2].options=[]
	assert.deepEqual(check(),[])
	r.barlines=[]
	assert.equal(context(input).signs[0].priority,null)
	r.barlines=[{id:1,U:9,staves:[0]}]
	assert.deepEqual(context(input).signs[0].targets,[])
	graph.masses[0]=point(9,6)
	assert.deepEqual(context(input).heads[1].after,[])
	r.barlines=[]
	r.heads.push({...head(2,11),stems:[1]})
	r.stems[1].heads.push(2)
	r.links.headStem.push({headId:2,stemId:1})
	assert.deepEqual(context(input).stems[1].heads,[1,2])
	assert.equal(context(input).lines[0].priority,null)
	r.links.headStem.pop()
	assert.deepEqual(context(input).stems[1].conflicts,[2])
}

const vars=['stem','rest'].map(kind=>({kind,ref:0,choices:[{ticks:'1'}]}))
const side={ids:[0,1],events:[0,1],options:[{voices:[[0,1]],ticks:'2',picks:[0,0]}]}
assert.deepEqual(residuals({vars},side,'3')[0].inspect.map(t=>t.required),['2','2'])
assert.deepEqual(residuals({vars},side,'1')[0].inspect.map(t=>t.required),['0','0'])
assert.deepEqual(residuals({vars},side,'0')[0].inspect,[])
