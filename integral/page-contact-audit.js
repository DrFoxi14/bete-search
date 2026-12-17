'use strict'
// Evaluation only. Mask adjacency does not establish a musical relation.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const dir='data/int-results/integral-pen-level-projection'
function contact(s,b){
	let adjacent=false
	for(let y=s.top;y<s.top+s.h;y++)for(let x=s.left;x<s.left+s.w;x++){
		if(!maskAt(s,x,y))continue
		if(maskAt(b,x,y))return 'shared'
		if(!adjacent)for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
			if(maskAt(b,i,j))adjacent=true
		}
	}
	return adjacent?'adjacent':'apart'
}
const reports=[]
for(const page of pages){
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const r=JSON.parse(fs.readFileSync(dir+'/'+page+'.json')).relations
	for(const useInkPaths of [false,true]){
		const trace={},e=evalPage(page,dir,trace,{useInkPaths})
		const stems=new Map(trace.stems),beams=new Map(trace.beams)
		const wrong=[],correct=[]
		for(const b of r.beams)for(const id of b.stems){
			const s=byId.get(stems.get(id)),bs=beams.get(b.id)
			if(!s||!bs?.length)continue
			const matched=bs.filter(i=>e.stemBeam.foundIds.includes(s.id+':'+i))
			const observations=(matched.length?matched:bs).map(i=>({beam:i,contact:contact(s,byId.get(i))}))
			const kind=observations.length===1?observations[0].contact:'multiple'
			const list=matched.length?correct:wrong
			list.push({stem:s.id,observations,kind})
		}
		assert.equal(wrong.length,e.stemBeam.wrong)
		assert.equal(correct.length,e.stemBeam.ok)
		reports.push({page,useInkPaths,wrong,correct})
	}
}
assert.equal(reports.length,30)
for(const mode of [false,true])for(const key of ['wrong','correct']){
	const kinds={}
	for(const t of reports.filter(t=>t.useInkPaths===mode).flatMap(t=>t[key]))kinds[t.kind]=(kinds[t.kind]||0)+1
	console.log({mode,key,kinds})
}
fs.writeFileSync('data/int-results/page-contact-audit.json',JSON.stringify(reports))
