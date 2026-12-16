'use strict'
// Synthetic graph fixtures, independent of the V1 annotations.
const assert=require('node:assert/strict')
const {index}=require('./cross-index')
const {sampled}=require('./anchor-cycle')
const full=require('./row-boundaries').hooks
const partial=require('./inner-boundaries').hooks
function fixture(open,transform){
	const im={width:96,height:96,v:new Uint8Array(96*96)}
	const nodes=[],edges=[],lines=Array.from({length:6},(_,id)=>({id,points:[]}))
	const node=(x,y)=>{
		const p=transform(x,y)
		return nodes.push({pixels:[p],masses:[],x:p[0],y:p[1]})-1
	}
	const edge=(a,b,line)=>{
		const e={a,b,id:edges.length,lineIds:[line],points:[nodes[a].pixels[0],nodes[b].pixels[0]]}
		edges.push(e)
		lines[line].points.push(...e.points)
		for(const [x,y] of sampled(e).points)im.v[Math.round(x)+96*Math.round(y)]=1
	}
	const sites=[]
	for(let i=0;i<5;i++){
		const x=34+(i%2)*18,y=12+i*16
		const active=!(open&(i===0?1:i===4?2:0))
		const v=node(x,active?y:y+(i===0?6:-6))
		if(i)edge(sites.at(-1),v,5)
		sites.push(v)
		const l=node(9,y),r=node(84,y)
		if(active){
			edge(l,v,i)
			edge(v,r,i)
		}else edge(l,r,i)
	}
	const rows=lines.slice(0,5).map(t=>({lineIds:[t.id]}))
	const r={staves:[{id:0,system:0,rows}],barlines:[],symbols:[],beams:[],stems:[],beamGroups:[],
		signals:[],unexplained:[],links:{beamStem:[]}}
	const input={relations:r,res:{lines,graph:{nodes,edges}}}
	const detect=()=>[full,partial].map(f=>f(index(input),im).length)
	return {r,rows,detect}
}
let checks=0
for(const transform of [(x,y)=>[x,y],(x,y)=>[95-y,x],(x,y)=>[y,x],(x,y)=>[95-x,95-y]]){
	for(let open=0;open<4;open++){
		const {r,rows,detect}=fixture(open,transform)
		const check=expected=>{assert.deepEqual(detect(),expected);checks++}
		check(open?[0,1]:[1,0])
		r.symbols.push({lineIds:[5]})
		check([0,0])
		r.symbols.pop()
		const saved=rows.slice()
		rows.splice(1,2,saved[2],saved[1])
		check([0,0])
		rows.splice(0,rows.length,...saved)
		r.stems.push({id:0,lineIds:[5],beams:[1],beamCount:1})
		r.links.beamStem.push({stemId:0,beamId:1})
		check([0,0])
	}
}
console.log({checks})
