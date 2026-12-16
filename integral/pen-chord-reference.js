'use strict'
// Evaluation only. Missing annotation edges remain missing in official scores.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const dir='data/int-results/integral-pen-chord'
function overlap(h,s,im){
	let pixels=0,ink=0
	for(let y=Math.max(h.top,s.top);y<Math.min(h.top+h.h,s.top+s.h);y++){
		for(let x=Math.max(h.left,s.left);x<Math.min(h.left+h.w,s.left+s.w);x++){
			if(!maskAt(h,x,y)||!maskAt(s,x,y))continue
			pixels++
			if(im.v[y*im.width+x])ink++
		}
	}
	return {pixels,ink}
}
const missing=[],mismatch=[]
for(const page of pages){
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trace={},e=evalPage(page,dir,trace)
	const {relations:r}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	const predicted=new Set()
	for(const l of r.links.headStem){
		const h=byId.get(heads.get(l.headId)),s=byId.get(stems.get(l.stemId))
		if(!h||!s)continue
		predicted.add(h.id+':'+s.id)
		if(!h.out.includes(s.id))mismatch.push({page,head:h.id,stem:s.id,...overlap(h,s,im)})
	}
	assert.equal(mismatch.filter(t=>t.page===page).length,e.headStem.wrong)
	for(const h of nodes.filter(n=>['noteheadHalf','noteheadFull'].includes(n.cls))){
		const links=h.out.map(i=>byId.get(i))
		if(links.some(t=>t.cls==='stem'))continue
		const beams=links.filter(t=>t.cls==='beam')
		if(!beams.length)continue
		const shared=[]
		for(const s of nodes.filter(n=>n.cls==='stem')){
			const contact=overlap(h,s,im)
			if(!contact.ink)continue
			const peers=s.in.map(i=>byId.get(i)).filter(t=>beams.some(b=>t.out.includes(b.id)))
			shared.push({stem:s.id,...contact,peers:peers.map(t=>t.id),predicted:predicted.has(h.id+':'+s.id)})
		}
		missing.push({page,head:h.id,beams:beams.map(t=>t.id),shared})
	}
}
fs.writeFileSync(dir+'/reference.json',JSON.stringify({missing,mismatch},null,'\t'))
console.log({beamedWithoutStem:missing.length,shared:missing.filter(t=>t.shared.length).length,mismatch})
