'use strict'
// Count missed reference heads once, even with multiple detected stems.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const displaced=process.argv.includes('--displaced')
const src='data/int-results/integral-'+(displaced?'dot-displacement':'chord-rings')
for(const useInkPaths of [false,true]){
	const stats={pages:0,missing:0,noStemInReference:0,noMatchedStem:0,empty:0,unmatchedOnly:0,mixed:0,matchedOnly:0}
	const records=[]
	for(const page of pages){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const r=JSON.parse(fs.readFileSync(src+'/'+page+'.json')).relations
		const trace={},ev=evalPage(page,src,trace,{useInkPaths})
		const found=new Set(trace.heads.map(t=>t[1])),owners=new Map(trace.heads)
		const pending=gt.nodes.filter(n=>/^notehead(Full|Half|Whole)$/.test(n.cls)&&!found.has(n.id))
		assert.equal(pending.length,ev.heads.gtMain-ev.heads.tpMain)
		stats.pages++
		for(const n of pending){
			const shafts=n.out.filter(i=>gt.byId.get(i).cls==='stem')
			const stems=trace.stems.filter(([,id])=>shafts.includes(id)).map(([i])=>i)
			const linked=r.stems.filter(s=>stems.includes(s.id)).flatMap(s=>s.heads)
			const matched=linked.filter(i=>owners.has(i))
			const key=!shafts.length?'noStemInReference':!stems.length?'noMatchedStem':
				!linked.length?'empty':!matched.length?'unmatchedOnly':matched.length===linked.length?'matchedOnly':'mixed'
			stats.missing++
			stats[key]++
			records.push({page,id:n.id,kind:n.cls,shafts,stems,linked,matched,key})
		}
	}
	console.log({useInkPaths,...stats})
	assert.equal(stats.pages,15)
	assert.equal(stats.missing,displaced?97:99)
	fs.writeFileSync('data/int-results/'+(displaced?'displaced':'chord')+'-missing-'+(useInkPaths?'paths':'segments')+'.json',JSON.stringify(records,null,'\t'))
}
