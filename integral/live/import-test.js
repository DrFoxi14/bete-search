'use strict'
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {decodeGray}=require('../../tools/muscima/png')
function analyze(width,height,v){
	const before=v.slice()
	const log=execFileSync(process.execPath,['integral/live/worker.js',width,height],{input:v,maxBuffer:128000000})
	assert.deepEqual(v,before)
	const last=JSON.parse(log.toString().trim().split('\n').at(-1))
	assert.equal(last.name,'review',last.error)
	assert.equal(last.step,last.count)
	console.log(width,height,last.step,last.values,last.issues)
	return last
}
const w=1200,h=800,v=new Uint8Array(w*h)
for(const [x,y] of [[40,100],[650,450]]){
	for(let i=0;i<5;i++)for(let d=0;d<3;d++)v.fill(255,x+w*(y+25*i+d),x+490+w*(y+25*i+d))
}
const sample=analyze(w,h,v)
assert.deepEqual(sample.issues,[{kind:'ambiguous-groups',fixed:0,total:10}])
assert.equal(sample.graph.heads.length,0)
if(process.argv.includes('--large')){
	const page=require('../../data/muscima-pp/splits.json').waves.v1.pages[0]
	const raw=decodeGray('data/muscima-pp/images/'+page+'.png')
	const width=2*Math.floor(raw.width/2),height=raw.height*2
	const copy=Uint8Array.from({length:width*height},(_,k)=>raw.v[Math.floor(k%width/2)+Math.floor(k/width/2)*raw.width])
	const {nodes}=require('../../tools/muscima/mung').parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=nodes.filter(t=>/^notehead(Full|Half|Whole)(Small)?$/.test(t.cls)&&t.left+t.w<=width/2)
	const half=Uint8Array.from({length:width*height/4},(_,k)=>raw.v[k%(width/2)+Math.floor(2*k/width)*raw.width])
	let original
	for(const factor of [1,2]){
		const result=analyze(width/2*factor,height/2*factor,factor===1?half:copy)
		if(factor===1)original=result
		else{
			assert.equal(result.pixelFactor,factor)
			assert.deepEqual(result.values,original.values)
			assert.deepEqual(result.graph,require('./grid-view').projectView(original.graph,factor))
		}
		const mapped=new Set()
		let outside=0,ambiguous=0
		for(const p of result.graph.heads){
			const x=(p.x+.5)/factor-.5,y=(p.y+.5)/factor-.5
			const hits=heads.filter(t=>x>=t.left&&x<t.left+t.w&&y>=t.top&&y<t.top+t.h)
			if(!hits.length)outside++
			else if(hits.length!==1||mapped.has(hits[0].id))ambiguous++
			else mapped.add(hits[0].id)
		}
		console.log({factor,boxes:heads.length,distinct:mapped.size,outside,ambiguous})
	}
}
