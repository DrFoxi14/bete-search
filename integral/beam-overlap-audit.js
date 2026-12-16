'use strict'
// Reference-only converse of the mask connectivity audit. An unlinked
// overlap is evidence about the annotation, not a label for the detector.
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {suffix}=require('./rhythm-input')
const root='data/int-results/'
const {rows}=JSON.parse(fs.readFileSync(root+'beam-mask-connectivity'+suffix+'.json'))
const conflicts=[]
let linked=0
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const expected=new Set(rows.filter(t=>t.page===page&&t.kind==='overlap').map(t=>t.stem+'/'+t.beam))
	const stems=nodes.filter(n=>n.cls==='stem')
	for(const b of nodes.filter(n=>n.cls==='beam')){
		const heads=b.in.map(i=>byId.get(i)).filter(h=>h.cls.startsWith('notehead'))
		for(const s of stems){
			const x0=Math.max(s.left,b.left),x1=Math.min(s.left+s.w,b.left+b.w)
			const y0=Math.max(s.top,b.top),y1=Math.min(s.top+s.h,b.top+b.h)
			if(x1<=x0||y1<=y0)continue
			let shared=0
			for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)
				if(im.v[y*im.width+x]&&maskAt(s,x,y)&&maskAt(b,x,y))shared++
			if(!shared)continue
			if(heads.some(h=>h.out.includes(s.id))){
				assert(expected.delete(s.id+'/'+b.id))
				linked++
				continue
			}
			const owners=s.in.map(i=>byId.get(i)).filter(h=>h.cls.startsWith('notehead'))
			const other=[...new Set(owners.flatMap(h=>h.out.filter(i=>byId.get(i).cls==='beam')))]
			conflicts.push({page,stem:s.id,beam:b.id,shared,heads:owners.map(h=>h.id),other})
		}
	}
	assert.equal(expected.size,0)
}
const totals={linked,unlinked:conflicts.length,pages:new Set(conflicts.map(t=>t.page)).size,
	withOtherBeam:conflicts.filter(t=>t.other.length).length}
fs.writeFileSync(root+'beam-overlap'+suffix+'.json',JSON.stringify({totals,conflicts},null,'\t'))
console.log(totals)
