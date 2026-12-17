'use strict'
const assert=require('node:assert/strict')
const {circuits,encode,decode}=require('./ink-paper-circuits')
const {search}=require('./paper-chord-search')
// Exhaust all small connected paper masks, including diagonal contacts.
const w=5
let tested=0
for(let bits=1;bits<512;bits++){
	const im={width:w,height:w,v:new Uint8Array(w*w).fill(255)},paper=[]
	for(let i=0;i<9;i++)if(bits&(1<<i)){
		const k=w+1+(i%3)+w*Math.floor(i/3)
		im.v[k]=0
		paper.push(k)
	}
	const seen=new Set([paper[0]])
	for(const k of seen)for(const j of [k-1,k+1,k-w,k+w])if(!im.v[j])seen.add(j)
	if(seen.size!==paper.length)continue
	const runs=[]
	for(const k of paper){
		const x=k%w,y=Math.floor(k/w)
		if(runs.at(-1)?.[0]===y&&runs.at(-1)[2]+1===x)runs.at(-1)[2]++
		else runs.push([y,x,x])
	}
	const g={faces:[{id:0,runs}]}
	const [{loops}]=circuits(g,im)
	const encoded=encode(g,im)
	assert.deepEqual(encoded[0].loops.map(t=>decode(t,w)),loops)
	const expected=paper.flatMap(k=>[-w,1,w,-1].flatMap((step,d)=>im.v[k+step]?[4*k+d]:[]))
	assert.deepEqual(loops.flatMap(t=>t.sides).sort((a,b)=>a-b),expected)
	tested++
}
assert.equal(tested,218)
for(let turn=0;turn<4;turn++){
	const move=(x,y)=>{
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [x,y]
	}
	const d=move(1,0),n=move(0,1)
	const pt=(u,v)=>{
		const [x,y]=move(u,v)
		return {x:x+8,y:y+8}
	}
	const im={width:17,height:17,v:new Uint8Array(289).fill(255)}
	const runs=[]
	for(let y=7;y<=9;y++){
		runs.push([y,7,9])
		im.v.fill(0,17*y+7,17*y+10)
	}
	const encoded=encode({faces:[{id:3,runs}]},im)
	const rows=[-3,3].map(v=>({a:v+8*(n[0]+n[1]),b:0}))
	const heads=[pt(4,3),pt(5,0)].map((p,id)=>({...p,id,staff:0,stems:[2]}))
	const r={frame:{d,n},heads,staves:[{id:0,rows}],barlines:[],stems:[{id:2,heads:[0,1],staff:0}]}
	assert.deepEqual(search(r,encoded,17).queries,[{face:3,head:1,staff:0,first:0}])
	r.barlines.push({staves:[0],U:3+8*(d[0]+d[1])})
	assert.deepEqual(search(r,encoded,17).queries,[])
}
console.log(tested,'connected masks and four chord rotations')
