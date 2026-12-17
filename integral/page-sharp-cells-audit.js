'use strict'
// Evaluation only. MuNG localizes the missing marks after inference.
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {cycle}=require('./accidental-cycle')
const {reports}=require('../data/int-results/page-accidentals-review.json')
function paper(n,im){
	const seen=new Set(),w=im.width
	let result='none'
	for(let x=n.left;x<n.left+n.w;x++)for(let y=n.top;y<n.top+n.h;y++){
		const key=x+y*w
		if(seen.has(key)||im.v[key])continue
		let inside=true,border=true
		const queue=new Set([key])
		for(const k of queue){
			seen.add(k)
			const u=k%w,v=Math.floor(k/w)
			if(u===n.left||v===n.top||u===n.left+n.w-1||v===n.top+n.h-1){
				inside=false
				continue
			}
			for(const j of [k-1,k+1,k-w,k+w]){
				if(!im.v[j])queue.add(j)
				else if(!maskAt(n,j%w,Math.floor(j/w)))border=false
			}
		}
		if(inside&&border)return 'full'
		if(inside)result='shared'
	}
	return result
}
function local(g,n){
	const hit=i=>maskAt(n,Math.round(g.nodes[i].x),Math.round(g.nodes[i].y))
	const touches=e=>hit(e.a)||hit(e.b)
	return g.faces.some(f=>{
		const es=f.boundary.edges.map(i=>g.edges[i])
		return es.some(touches)&&cycle(es)?.rim.every(touches)
	})
}
const counts={full:[0,0],shared:[0,0],none:[0,0]}
for(const page of pages){
	const {gaps}=reports.find(t=>t.page===page)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {res:{graph:g}}=require('../data/int-results/integral-opposed-tails/'+page+'.json')
	const marks=new Set(gaps.filter(q=>q.code==='noMark').map(q=>Number(q.key.split('/')[0])))
	for(const id of marks){
		const n=byId.get(id)
		if(n.cls==='accidentalSharp')counts[paper(n,im)][Number(local(g,n))]++
	}
}
assert.equal(reports.length,pages.length)
console.log('Without / with local graph cycle',counts)
