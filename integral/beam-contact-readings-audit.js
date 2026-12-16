'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {check}=require('./beam-domains-oracle')
const {source,suffix}=require('./rhythm-input')
const root='data/int-results/'
const report=[]
for(const page of pages){
	const groups=JSON.parse(fs.readFileSync(root+'joint-rhythm'+suffix+'/'+page+'.json','utf8'))
	const trace={}
	if(!groups.some(q=>q.contactReadings))continue
	evalPage(page,source,trace)
	const H=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const g of groups)for(const {option,reading:d} of g.contactReadings||[]){
		assert.deepEqual(g.members,d.members)
		assert.equal(d.duration,null)
		assert(d.events.every(t=>t.duration===null))
		const solutions=d.branches.map(({totals,events,...q})=>q)
		check(d.sites,d.bars,{solutions,ways:String(solutions.reduce((k,q)=>k+BigInt(q.ways),0n))})
		const original=g.bars.find(t=>t.id===option.beam)
		assert(original.stems.includes(option.release))
		assert.deepEqual(d.bars.find(t=>t.id===option.beam).stems,original.stems.filter(i=>i!==option.release))
		const fits=q=>q.events.every((v,i)=>v.options.some(o=>v.heads.every(id=>{
			const h=byId.get(H.get(id))
			const dots=h.out.filter(j=>byId.get(j).cls==='augmentationDot'&&byId.get(j).in.includes(h.id)).length
			const count=h.out.filter(j=>byId.get(j).cls==='beam').length
			const [n,den]=o.quarter.split('/').map(BigInt)
			return h.cls==='noteheadFull'&&count===q.counts[i]&&dots===o.dots&&n*(1n<<BigInt(count+dots))===den*((2n<<BigInt(dots))-1n)
		})))
		const primary=g.branches.some(fits),alternative=d.branches.some(fits)
		report.push({page,members:g.members,primary,alternative})
	}
}
assert(report.length)
fs.writeFileSync(root+'contact-readings'+suffix+'.json',JSON.stringify(report,null,'\t'))
console.log(report)
