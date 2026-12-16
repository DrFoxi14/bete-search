'use strict'
// Evaluation only. Mask contact and beam membership are independent
// diagnostics. Neither changes the reference graph or evaluator score.
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {source,suffix}=require('./rhythm-input')
const report=[]
for(const page of pages){
	const trace={},e=evalPage(page,source,trace)
	if(!e.headStem.wrong)continue
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8'))
	const H=new Map(trace.heads),S=new Map(trace.stems)
	function pixels(n){
		const result=new Set()
		for(let y=0;y<n.h;y++)for(let x=0;x<n.w;x++){
			const k=(y+n.top)*im.width+x+n.left
			if(n.mask[y*n.w+x]&&im.v[k])result.add(k)
		}
		return result
	}
	function contact(h,s){
		const a=pixels(h),b=pixels(s)
		let shared=0,touch=0
		for(const k of a){
			if(b.has(k))shared++
			const near=[-1,0,1].some(dx=>k%im.width+dx>=0&&k%im.width+dx<im.width&&
				[-1,0,1].some(dy=>b.has(k+dx+im.width*dy)))
			if(near)touch++
		}
		const targets=cls=>h.out.filter(i=>byId.get(i).cls===cls)
		return {head:h.id,stem:s.id,shared,touch,staff:targets('staff'),beams:targets('beam')}
	}
	const wrong=[]
	for(const t of r.links.headStem){
		const h=byId.get(H.get(t.headId)),s=byId.get(S.get(t.stemId))
		if(!h||!s||h.out.includes(s.id))continue
		const owners=s.in.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
		const expected=h.out.map(i=>byId.get(i)).filter(n=>n.cls==='stem')
		wrong.push({prediction:contact(h,s),reverse:s.in.includes(h.id),
			owners:owners.map(n=>contact(n,s)),expected:expected.map(n=>contact(h,n))})
	}
	assert.equal(wrong.length,e.headStem.wrong)
	report.push({page,wrong})
}
fs.writeFileSync('data/int-results/head-stem-disagreements'+suffix+'.json',JSON.stringify(report,null,2))
console.log(JSON.stringify(report))
