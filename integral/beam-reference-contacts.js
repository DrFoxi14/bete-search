'use strict'
// Reference-only comparison of mask intersections with head-mediated
// stem ownership. An overlap is not itself a musical assertion.
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const totals={pages:pages.length,beams:0,oneOwner:0,oneOwnerBoth:0,oneOwnerBothExtra:0,unlinkedContacts:0}
const report=[]
for(const page of pages){
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const owners=new Map(),at=new Map()
	function each(n,visit){
		for(let y=0;y<n.h;y++)for(let x=0;x<n.w;x++){
			const k=(y+n.top)*im.width+x+n.left
			if(n.mask[y*n.w+x]&&im.v[k])visit(k)
		}
	}
	for(const s of nodes.filter(n=>n.cls==='stem'))each(s,k=>{
		if(!at.has(k))at.set(k,[])
		at.get(k).push(s.id)
	})
	for(const h of nodes.filter(n=>n.cls.startsWith('notehead'))){
		const targets=h.out.map(i=>byId.get(i))
		for(const b of targets.filter(t=>t.cls==='beam')){
			if(!owners.has(b.id))owners.set(b.id,new Set())
			for(const s of targets.filter(t=>t.cls==='stem'))owners.get(b.id).add(s.id)
		}
	}
	for(const b of nodes.filter(n=>n.cls==='beam')){
		const stems=owners.get(b.id)||new Set(),counts=new Map()
		each(b,k=>{
			for(const i of at.get(k)||[])counts.set(i,(counts.get(i)||0)+1)
		})
		totals.beams++
		if(stems.size===1){
			totals.oneOwner++
			if(counts.size>=2&&counts.has([...stems][0])){
				if(counts.size===2)totals.oneOwnerBoth++
				else totals.oneOwnerBothExtra++
			}
		}
		const extra=[...counts.keys()].filter(i=>!stems.has(i))
		totals.unlinkedContacts+=extra.length
		if(extra.length)report.push({page,beam:b.id,owners:[...stems],overlap:[...counts],extra})
	}
}
fs.writeFileSync('data/int-results/beam-reference-contacts.json',JSON.stringify({totals,report},null,2))
console.log(totals)
