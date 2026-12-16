'use strict'
// Reference-only diagnosis of components where recall alone hides disagreement.
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {source,suffix}=require('./rhythm-input')
const root='data/int-results/'
const {reference,losses}=require('../'+root+'rhythm-census'+suffix+'.json')
const cases=[],counts={}
for(const page of pages){
	const targets=reference.filter(c=>c.page===page&&!c.complete&&!Object.values(c.absent).some(a=>a.length))
	if(!targets.length)continue
	const trace={}
	evalPage(page,source,trace)
	const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8'))
	const S=new Map(trace.stems),B=new Map(trace.beams),H=new Map(trace.heads)
	for(const c of targets){
		const members=c.matches.flat()
		const sites=r.stems.filter(s=>members.includes(s.id))
		const bars=r.beams.filter(b=>b.stems.some(i=>members.includes(i)))
		const outside=sites.filter(s=>!c.stems.includes(S.get(s.id))).map(s=>({stem:s.id,ref:S.get(s.id)??null,
			heads:s.heads.map(i=>H.get(i)??null)}))
		const multiplicity=sites.filter(s=>s.beamCount!==s.beams.length).map(s=>({stem:s.id,count:s.beamCount,links:s.beams.length}))
		const foreign=bars.filter(b=>!B.get(b.id)?.some(j=>c.beams.includes(j))).map(b=>b.id)
		const multiple=bars.filter(b=>B.get(b.id)?.length>1).map(b=>({beam:b.id,refs:B.get(b.id)}))
		const extraHeads=sites.flatMap(s=>s.heads.filter(i=>!c.heads.includes(H.get(i))))
		const flags={outside,multiplicity,foreign,multiple,extraHeads}
		const reasons=Object.keys(flags).filter(k=>flags[k].length)
		const key=reasons.join('/')||'other'
		counts[key]=(counts[key]||0)+1
		cases.push({page,beams:c.beams,members,...flags,issues:c.issues})
	}
}
assert.equal(cases.length,losses['all-mapped']||0)
fs.writeFileSync(root+'surplus'+suffix+'.json',JSON.stringify({counts,cases},null,'\t'))
console.log(counts)
