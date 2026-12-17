'use strict'
const assert=require('node:assert/strict')
const {forks}=require('./pen-row-forks')
const {review,project}=require('./score-row-forks')
const bars=[0,1],slot={staff:0,bars,open:[]}
function fixture(d,shear){
	const n=[-d[1],d[0]],width=121
	const im={width,height:width,v:new Uint8Array(width*width)}
	const xy=([u,v])=>d.map((x,i)=>60+x*(u+shear*v)+n[i]*v)
	const mark=([x,y])=>{im.v[y*width+x]=1}
	const nodes=[],edges=[],lines=[],unexplained=[]
	function node(u,v){
		const [x,y]=xy([u,v]),id=nodes.length
		nodes.push({id,x,y,masses:[],pixels:[[x,y]]})
		mark([x,y])
		return id
	}
	const rows=Array.from({length:5},(_,i)=>({lineIds:[i]}))
	function arc(a,b,row,via=[]){
		const id=edges.length,lineId=row??(rows.length+id)
		const points=[],vertices=[nodes[a].pixels[0],...via.map(xy),nodes[b].pixels[0]]
		for(let k=1;k<vertices.length;k++){
			const [x,y]=vertices[k-1],dx=vertices[k][0]-x,dy=vertices[k][1]-y,len=Math.max(Math.abs(dx),Math.abs(dy))
			for(let j=0;j<len;j++)points.push([x+Math.round(j*dx/len),y+Math.round(j*dy/len)])
		}
		points.push(vertices.at(-1))
		points.forEach(mark)
		edges.push({id,a,b,points,lineIds:[lineId]})
		if(!lines[lineId])lines[lineId]={id:lineId,points:[]}
		lines[lineId].points.push(...points)
		if(row===null)unexplained.push({kind:'trăsătură',edges:[id],touches:{heads:[],stems:[],beams:[],barlines:[],masses:[]},measures:[slot]})
	}
	const left=node(-12,0),loop=node(-7,0),right=node(11,-4),fork=node(16,-8)
	arc(loop,loop,null,[[-5,-2],[-3,0],[-5,2]])
	arc(node(-24,0),left,2)
	arc(left,loop,2)
	arc(right,fork,null)
	arc(right,node(6,-6),null)
	arc(node(-24,-8),fork,1)
	arc(fork,node(24,-8),1)
	let a=left,b=right
	for(let i=2;i<=4;i++){
		const y=(i-2)*8,x=i===2?loop:node(-12,y),z=node(11,y)
		if(i!==2){
			arc(a,x,null)
			arc(node(-24,y),x,i)
			a=x
		}
		arc(b,z,null)
		b=z
		arc(x,z,i)
		arc(z,node(24,y),i)
	}
	arc(a,node(-12,20),null)
	arc(b,node(11,20),null)
	const centre=60*(d[0]+d[1])
	const relations={frame:{d,n},staves:[{id:0,rows}],unexplained,heads:[{id:9}],stems:[{id:12}],links:{headStem:[]},
		barlines:[{id:0,U:centre-50},{id:1,U:centre+50}]}
	const input={res:{graph:{nodes,edges},lines:lines.filter(Boolean)},relations}
	return {input,im}
}
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const shear of [-1,0,1]){
	const {input,im}=fixture(d,shear)
	const prior={emptyRest:{intervals:[slot]},ownerJoin:{groups:[]},singleEvent:{groups:[]}}
	const result=review(input,im,{unit:4},{sides:[]},prior)
	assert.equal(result.proposals.length,1,JSON.stringify([d,shear,forks(input,im,[slot])]))
	const q=result.proposals[0]
	assert(q.options.every(t=>t.compatible===null))
	const projected=project(input,q).relations
	assert.deepEqual(projected.stems.slice(-2).map(s=>[s.beams,s.beamCount]),[[[],0],[[],0]])
	assert.deepEqual(projected.links.headStem.map(t=>[t.headId,t.stemId]),[[10,13],[11,14]])
	assert.equal(input.relations.heads.length,1)
	const {graph:g}=input.res
	const loop=g.edges.find(t=>t.a===t.b)
	input.relations.unexplained=input.relations.unexplained.filter(t=>!t.edges.includes(loop.id))
	assert.deepEqual(forks(input,im,[slot]),[])
}
