'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {solve}=require('./augmentation')
const {source,suffix}=require('./rhythm-input')
const root='data/int-results/'
const sum={groups:0,events:0,ambiguous:0,variableGroups:0,dotted:0,missing:0,conflicts:0,uniqueGivenSpan:0}
const report=[]
for(const page of pages){
	const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const {groups,augmentation}=JSON.parse(fs.readFileSync(root+'integral-rhythm'+suffix+'/'+page+'.json'))
	const results=groups.filter(g=>g.events.length).map(g=>({g,result:solve(g,r.signals)}))
	if(suffix==='-row-tip'||suffix==='-flank-dots')assert.deepEqual(augmentation,results.map(({g,result})=>({members:g.members,result})))
	const trace={}
	evalPage(page,source,trace)
	const heads=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const {g,result} of results){
		sum.groups++
		sum.events+=g.events.length
		const entry={page,members:g.members,warnings:g.warnings,result}
		report.push(entry)
		if(result.reason){sum.conflicts++;continue}
		if(result.totals.length>1)sum.variableGroups++
		const reference=g.events.map(e=>{
			const counts=e.heads.map(i=>{
				const h=byId.get(heads.get(i))
				const dots=h.out.map(id=>byId.get(id)).filter(n=>n.cls==='augmentationDot'&&n.in.includes(h.id))
				const beams=h.out.filter(id=>byId.get(id).cls==='beam')
				assert.equal(beams.length,e.beams.length)
				return dots.length
			})
			if(new Set(counts).size!==1)return null
			return counts[0]
		})
		entry.reference=reference
		let span=0,den=1
		for(const [i,e] of result.events.entries()){
			assert.equal(e.duration,null)
			const dots=reference[i]
			if(dots===null){sum.conflicts++;continue}
			const b=g.events[i].beams.length
			let value=1/2**b
			for(let j=1;j<=dots;j++)value+=1/2**(b+j)
			span+=value
			den=Math.max(den,2**(b+dots))
			if(dots)sum.dotted++
			if(e.options.length>1)sum.ambiguous++
			if(!e.options.some(o=>{
				const [n,d]=o.quarter.split('/').map(Number)
				return o.dots===dots&&n/d===value
			}))sum.missing++
		}
		// Counterfactual verification only. This span is not known at inference.
		if(reference.includes(null))continue
		const oracle=solve(g,r.signals,span*den+'/'+den)
		if(oracle.events)for(const [i,e] of oracle.events.entries()){
			assert(e.options.some(o=>o.dots===reference[i]))
			if(e.options.length===1&&result.events[i].options.length>1)sum.uniqueGivenSpan++
		}
	}
}
fs.writeFileSync(root+'augmentation'+suffix+'.json',JSON.stringify({sum,report},null,'\t'))
console.log(sum)
assert(sum.groups&&sum.events)
const previous={'-flank-dots':'-row-tip','-span-dots':'-ledger-cross','-row-tip':'-span-dots'}[suffix]
if(previous){
	const prior=JSON.parse(fs.readFileSync(root+'augmentation'+previous+'.json'))
	assert.equal(report.length,prior.report.length)
	assert.equal(sum.conflicts,0)
	assert(sum.missing<prior.sum.missing)
	for(const [i,t] of report.entries()){
		const old=prior.report[i]
		assert.deepEqual(t.members,old.members)
		assert.equal(t.page,old.page)
		assert.deepEqual(t.reference,old.reference)
		assert(old.result.totals.every(v=>t.result.totals.includes(v)))
		for(const [k,e] of t.result.events.entries()){
			const prev=old.result.events[k]
			assert.deepEqual({...e,options:prev.options},prev)
			assert.deepEqual(e.options.slice(0,prev.options.length),prev.options)
			for(const o of e.options.slice(prev.options.length))assert.equal(o.dots,t.reference[k])
		}
	}
}
