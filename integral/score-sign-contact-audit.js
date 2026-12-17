'use strict'
// Evaluation only. Check actual ink immediately outside each reference
// mark against the staffLine masks, without erasing any staff pixels.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {reports,totals}=require('../data/int-results/page-accidentals-review.json')
const counts={},details=[]
for(const page of pages){
	const {width:w,height:h,v}=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=new Uint8Array(v.length)
	const {res:{graph:g}}=JSON.parse(fs.readFileSync('data/int-results/integral-island-signs/'+page+'.json'))
	const key=([x,y])=>Math.round(x)+w*Math.round(y)
	function each(n,fn){
		for(let i=0;i<n.mask.length;i++)if(n.mask[i]){
			const x=n.left+i%n.w,y=n.top+Math.floor(i/n.w)
			assert(x>=0&&x<w&&y>=0&&y<h)
			fn(y*w+x)
		}
	}
	for(const n of nodes)if(n.cls==='staffLine')each(n,k=>{lines[k]=1})
	const {records,gaps}=reports.find(t=>t.page===page)
	for(const n of nodes.filter(t=>t.cls.startsWith('accidental'))){
		const keys=records.filter(t=>t.hits.includes(n.id)).map(t=>({head:t.owner,state:'linked'}))
		for(const {key,code} of gaps){
			const [mark,head]=key.split('/').map(Number)
			if(mark===n.id)keys.push({head,state:code})
		}
		if(!keys.length)continue
		const ink=new Set(),outside=new Set()
		let blank=0,shared=0
		each(n,k=>{
			if(!v[k]){blank++;return}
			ink.add(k)
			if(lines[k])shared++
		})
		const seen=new Set()
		let pieces=0
		for(const start of ink){
			if(seen.has(start))continue
			pieces++
			const queue=new Set([start])
			for(const k of queue){
				seen.add(k)
				for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
					const x=k%w+dx,j=k+dx+w*dy
					if(x<0||x>=w||!v[j])continue
					if(ink.has(j))queue.add(j)
					else outside.add(j)
				}
			}
		}
		const other=[...outside].filter(k=>!lines[k]).length
		const category=!ink.size?'empty':other?'nonRow':outside.size?'rowOnly':'isolated'
		let graph
		if(category==='isolated'){
			const edges=g.edges.filter(e=>e.points.some(p=>ink.has(key(p))))
			const vertices=new Set(edges.flatMap(e=>[e.a,e.b]))
			const tips=[...vertices].filter(i=>g.nodes[i].kind==='end')
			const masses=g.masses.filter(m=>m.runs.some(([y,x,z])=>{
				for(let i=x;i<=z;i++)if(ink.has(y*w+i))return true
				return false
			}))
			const cells=g.faces.filter(f=>f.boundary.edges.some(i=>edges.includes(g.edges[i]))||
				f.boundary.masses.some(i=>masses.includes(g.masses[i])))
			graph={edges:edges.length,tips:tips.length,masses:masses.length,cells:cells.length}
		}
		for(const {head,state} of keys){
			const c=counts[state]??={total:0,isolated:0,rowOnly:0,nonRow:0,empty:0,split:0,shared:0,blank:0}
			c.total++
			c[category]++
			if(pieces>1)c.split++
			if(shared)c.shared++
			if(blank)c.blank++
			details.push({page,mark:n.id,kind:n.cls,head,state,category,graph,pieces,shared,blank,exits:outside.size,other})
		}
	}
}
assert.equal(details.length,totals.reference)
assert.equal(counts.linked.total,totals.confirmed)
assert.equal(new Set(details.map(t=>[t.page,t.mark,t.head].join('/'))).size,details.length)
fs.writeFileSync('data/int-results/sign-contact.json',JSON.stringify({counts,details}))
console.log(counts)
