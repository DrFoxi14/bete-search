'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {check}=require('./beam-domains-oracle')
const {source,suffix}=require('./rhythm-input')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const {report}=read('rhythm-census'+suffix)
const sum={groups:0,incomplete:0,blocked:0,nonstandard:0,excluded:0,covered:0,events:0,single:0,dotted:0,uniqueGroups:0}
const rows=[],duplicates=[]
for(const page of pages){
	const groups=read('joint-rhythm'+suffix+'/'+page)
	const trace={}
	evalPage(page,source,trace)
	const H=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const g of groups){
		const base=report.find(t=>t.page===page&&t.members.join()===g.members.join())
		assert.deepEqual(g.issues,base.issues)
		assert(g.issues.length&&g.duration===null&&g.events.every(v=>v.duration===null))
		const row={page,members:g.members,issues:g.issues}
		rows.push(row)
		sum.groups++
		if(g.status==='conditional'){
			const solutions=g.branches.map(({events,totals,...q})=>q)
			check(g.sites,g.bars,{solutions,ways:String(solutions.reduce((k,q)=>k+BigInt(q.ways),0n))})
		}
		if(!base.complete){row.status='incomplete';sum.incomplete++;continue}
		if(g.status==='blocked'){row.status=g.reason;sum.blocked++;continue}
		const owners=g.sites.map(s=>s.heads.map(i=>byId.get(H.get(i))))
		if(owners.flat().some(h=>h.cls!=='noteheadFull')){row.status='nonstandard';sum.nonstandard++;continue}
		const truth=owners.map(hs=>hs.map(h=>{
			const annotations=h.out.map(i=>byId.get(i)).filter(n=>n.cls==='augmentationDot'&&n.in.includes(h.id))
			const distinct=[]
			for(const n of annotations){
				const prior=distinct.find(q=>q.left===n.left&&q.top===n.top&&q.w===n.w&&q.h===n.h&&
					q.in.length===n.in.length&&q.in.every(i=>n.in.includes(i))&&q.mask.every((v,i)=>n.mask[i]===v))
				if(prior)duplicates.push({page,head:h.id,ids:[prior.id,n.id]})
				else distinct.push(n)
			}
			return {
				count:h.out.filter(i=>byId.get(i).cls==='beam').length,
				dots:annotations.length,distinct:distinct.length
			}
		}))
		const fits=key=>g.branches.some(q=>q.events.every((v,i)=>v.options.some(o=>truth[i].every(t=>{
			const {count}=t,dots=t[key]
			const [n,d]=o.quarter.split('/').map(BigInt)
			return count===q.counts[i]&&dots===o.dots&&n*(1n<<BigInt(count+dots))===d*((2n<<BigInt(dots))-1n)
		}))))
		row.distinctFits=fits('distinct')
		if(!fits('dots')){row.status='excluded';row.truth=truth;sum.excluded++;continue}
		row.status='covered'
		sum.covered++
		sum.events+=g.events.length
		sum.dotted+=truth.filter(hs=>hs.some(h=>h.dots)).length
		row.single=g.events.filter(v=>v.options.length===1).length
		sum.single+=row.single
		if(row.single===g.events.length)sum.uniqueGroups++
	}
}
assert.equal(sum.groups,sum.incomplete+sum.blocked+sum.nonstandard+sum.excluded+sum.covered)
fs.writeFileSync(root+'joint-audit'+suffix+'.json',JSON.stringify({sum,duplicates,rows},null,'\t'))
console.log(sum,{duplicates,distinctOnly:rows.filter(t=>t.status==='excluded'&&t.distinctFits).length})
