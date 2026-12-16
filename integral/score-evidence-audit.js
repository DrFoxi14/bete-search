'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {dir,source}=require('./score-source')
const read=file=>JSON.parse(fs.readFileSync(dir+file+'.json','utf8'))
const reports=read('audit')
const stats={pages:0,stems:0,empty:0,unlinked:0,priorAbsent:0,available:0,excluded:0}
const missed=[],guarded=[],absent=[],reasons={}
for(const page of pages){
	stats.pages++
	const trace={}
	evalPage(page,source,trace)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	const data=read(page+'.evidence'),model=read(page+'.fill')
	assert.equal(data.length,model.vars.filter(v=>v.kind==='stem').length)
	for(const t of data){
		stats.stems++
		const v=model.vars.find(v=>v.kind==='stem'&&v.ref===t.stem)
		assert.equal(t.duration,null)
		assert(t.conditional)
		assert.deepEqual(t.options.map(q=>q.index),v.retained)
		if(!t.options.length)stats.empty++
		if(t.options.some(q=>q.unlinked))stats.unlinked++
		const owners=t.heads.map(i=>byId.get(heads.get(i)))
		if(!owners.length||!owners.every(h=>h&&['noteheadFull','noteheadHalf'].includes(h.cls)&&h.out.includes(stems.get(t.stem))))continue
		if(owners.some(h=>h.out.some(i=>byId.get(i).cls.startsWith('flag'))))continue
		const fits=q=>q.reading!=='unassigned'&&owners.every(h=>{
			const marks=h.out.map(i=>byId.get(i))
			return !q.flag&&q.hollow===(h.cls==='noteheadHalf')&&q.count===marks.filter(n=>n.cls==='beam').length&&
				q.d===marks.filter(n=>n.cls==='augmentationDot'&&n.in.includes(h.id)).length
		})
		if(!v.choices.some(fits)){
			stats.priorAbsent++
			const expected=owners.map(h=>{
				const marks=h.out.map(i=>byId.get(i))
				return {hollow:h.cls==='noteheadHalf',count:marks.filter(n=>n.cls==='beam').length,
					d:marks.filter(n=>n.cls==='augmentationDot'&&n.in.includes(h.id)).length}
			})
			const missing=['hollow','count','d'].filter(k=>!v.choices.some(q=>!q.flag&&expected.every(e=>e[k]===q[k])))
			const reason=missing.join('+')||'combination'
			reasons[reason]=(reasons[reason]||0)+1
			absent.push({page,stem:t.stem,heads:t.heads,expected,reason})
			continue
		}
		stats.available++
		const retained=t.options.find(fits)
		if(!retained){
			stats.excluded++
			missed.push({page,stem:t.stem})
		}else if(reports.some(r=>r.errors.some(e=>e.page===page&&e.stem===t.stem))){
			guarded.push({page,stem:t.stem,option:retained})
		}
	}
}
const failures=reports.flatMap(r=>r.errors)
console.log(stats,reasons,{conditionalExclusions:failures.length,guarded:guarded.length})
fs.writeFileSync(dir+'evidence-audit.json',JSON.stringify({stats,missed,guarded,reasons,absent},null,'\t'))
assert.equal(stats.excluded,0)
for(const e of failures)assert(guarded.some(t=>t.page===e.page&&t.stem===e.stem))
