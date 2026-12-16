'use strict'
const assert=require('node:assert/strict')
const fs=require('fs')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {source,suffix}=require('./rhythm-input')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const prior='-beam-chord-axis'
const [a,b]=[prior,suffix].map(k=>read('rhythm-census'+k))
const changes=[]
let events=0
for(const [i,t] of b.report.entries()){
	const old=a.report[i]
	if(!old.issues.includes('punte-deschisă')||t.issues.includes('punte-deschisă'))continue
	assert.deepEqual(old.issues,['punte-deschisă'])
	assert.deepEqual(t,{...old,prior:true,issues:[]})
	assert(t.complete&&!t.missing.length)
	const page=t.page,trace={}
	evalPage(page,source,trace)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const out=read('integral-rhythm'+suffix+'/'+page)
	const match=q=>q.members.join()===t.members.join()
	const group=out.groups.find(match)
	const result=out.augmentation.find(match).result
	const {proof}=group.bridges.find(q=>q.proof.scope==='current-stem-graph')
	const [ref]=new Map(trace.beams).get(proof.beam)
	const bar=byId.get(ref)
	assert.deepEqual(t.components,[[ref]])
	const {graph:g}=read('integral'+prior+'/'+page).res
	const pts=proof.route.flatMap(id=>g.edges.find(e=>e.id===id).points)
	const hits=pts.filter(([x,y])=>maskAt(bar,Math.round(x),Math.round(y))).length
	assert(hits)
	assert.equal(group.events.length,t.members.length)
	for(const v of group.events){
		const event=result.events.find(q=>q.stem===v.stem)
		assert.equal(event.duration,null)
		assert.deepEqual(event.options,[{dots:0,quarter:'1/2'}])
		for(const id of v.heads){
			const h=byId.get(new Map(trace.heads).get(id))
			assert.equal(h.cls,'noteheadFull')
			assert.deepEqual(h.out.filter(i=>byId.get(i).cls==='beam'),[ref])
			assert(!h.out.some(i=>byId.get(i).cls==='augmentationDot'))
		}
		events++
	}
	changes.push({page,members:t.members,ref,hits,total:pts.length,proof})
	a.report[i]=t
	const c=a.reference.find(q=>q.page===page&&q.beams.includes(ref))
	assert.deepEqual(c.issues,old.issues)
	c.issues=[]
}
const n=changes.length
assert(n)
a.sum.blocked-=n
a.sum.projected+=n
a.sum.verified+=n
a.sum.events+=events
assert.deepEqual(a,b)
for(const name of ['joint-audit','beam-fill-audit','contact-readings']){
	assert.deepEqual(read(name+prior),read(name+suffix))
}
fs.writeFileSync(root+'bridge-path-audit.json',JSON.stringify(changes,null,'\t'))
console.log(changes)
