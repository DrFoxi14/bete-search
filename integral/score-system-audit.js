'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {subsystem}=require('./score-equations')
const {compile,models}=require('./score-system')
const dir='data/int-results/score-system/',source='data/int-results/integral-ledger-fragments'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const report=[]
for(const {suffix,allowUnlinked,reviewFill} of models){
	const stats={allowUnlinked,reviewFill,pages:0,stems:0,rests:0,beams:0,spans:0,active:0,syncComponents:0,syncSolutions:0,individualMatches:0,individualMismatch:0,priorExclusions:0,
		conflicts:0,empty:0,cores:0,witnesses:0,narrowed:0,checked:0,excludedTruth:0,priorMismatch:0,priorAbsent:0}
	const conflicts=[],errors=[],intervals=[]
	for(const page of pages){
		const input=read(source+'/'+page),r=input.relations,b=input.brain
		const data=read(dir+page+suffix)
		const model=compile(input,allowUnlinked,reviewFill),{vars,rows}=model
		const {components,status,reconstructed,independent,...stored}=data
		if(reviewFill){
			assert.deepEqual(independent.flatMap(c=>c.ids).sort((a,b)=>a-b),vars.map((_,i)=>i))
			assert.deepEqual(independent.flatMap(c=>c.rows).sort((a,b)=>a-b),rows.flatMap((t,i)=>t.kind==='incidence'?[i]:[]))
			for(const c of independent){
				for(const w of c.witnesses){
					assert.equal(w.length,c.ids.length)
					assert(w.every((v,k)=>Number.isInteger(v)&&v>=0&&v<vars[c.ids[k]].choices.length))
					for(const j of c.rows)assert.equal(rows[j].terms.reduce((s,t)=>s+t.values[w[c.ids.indexOf(t.id)]],0n),rows[j].target)
				}
				for(const [k,id] of c.ids.entries()){
					const v=stored.vars[id],full=components.find(q=>q.ids.includes(id))
					const projected=full.support[full.ids.indexOf(id)]
					assert.deepEqual(v.retained,[...new Set(c.witnesses.map(w=>w[k]))].sort((a,b)=>a-b))
					assert.deepEqual(v.retained,c.support[k])
					assert(projected.every(a=>v.retained.includes(a)))
					assert.deepEqual(v.excludedOnlyBySynchrony,v.retained.filter(a=>!projected.includes(a)))
					delete v.retained
					delete v.excludedOnlyBySynchrony
				}
			}
		}
		assert.equal(status,'conditional')
		assert.equal(reconstructed,false)
		assert.deepEqual(stored,JSON.parse(JSON.stringify(model,(_,v)=>typeof v==='bigint'?String(v):v)))
		const trace={}
		evalPage(page,source,trace)
		const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const heads=new Map(trace.heads),stems=new Map(trace.stems)
		const sizes=vars.map(t=>t.choices.length)
		stats.pages++
		stats.priorMismatch+=b.events.filter(e=>e.stem!=null&&!r.stems.some(s=>s.id===e.stem&&s.heads.join()===e.heads.join())).length
		stats.priorAbsent+=r.stems.filter(s=>!b.events.some(e=>e.stem===s.id)).length
		stats.spans+=model.spans.length
		stats.active+=rows.filter(t=>t.kind==='synchrony').length
		for(const v of vars){
			stats[v.kind+'s']++
			if(v.kind!=='beam')assert.equal(v.duration,null)
		}
		assert.deepEqual(components.flatMap(c=>c.ids).sort((a,b)=>a-b),vars.map((_,i)=>i))
		assert.deepEqual(components.flatMap(c=>c.rows).sort((a,b)=>a-b),rows.map((_,i)=>i))
		for(const c of components){
			const sync=c.rows.some(j=>rows[j].kind==='synchrony')
			if(sync){
				stats.syncComponents++
				for(const j of c.rows.filter(i=>rows[i].kind==='synchrony')){
					const include=new Set(rows[j].terms.map(t=>t.id)),local=new Set([j])
					for(const id of include)for(const i of c.rows){
						const row=rows[i]
						if(row.kind!=='incidence'||local.has(i)||!row.terms.some(t=>t.id===id))continue
						local.add(i)
						for(const term of row.terms)include.add(term.id)
					}
					const compatible=subsystem(sizes,rows,[...local])
					if(compatible)stats.individualMatches++
					else stats.individualMismatch++
					intervals.push({page,span:rows[j].span,compatible})
				}
			}
			if(!c.witnesses.length){
				stats.conflicts++
				const core=c.conflict
				if(core.empty.length){
					assert(core.empty.every(i=>c.ids.includes(i)&&!sizes[i]))
					stats.empty++
				}else{
					assert(core.rows.length&&core.rows.every(j=>c.rows.includes(j)))
					assert(!subsystem(sizes,rows,core.rows))
					for(const j of core.rows)assert(subsystem(sizes,rows,core.rows.filter(i=>i!==j)))
					stats.cores++
				}
				conflicts.push({page,sync,empty:core.empty.map(i=>vars[i].ref),constraints:core.rows.map(j=>rows[j].kind==='incidence'?{stem:rows[j].stem}:model.spans[rows[j].span])})
				continue
			}
			if(sync)stats.syncSolutions++
			for(const w of c.witnesses){
				stats.witnesses++
				assert.equal(w.length,c.ids.length)
				assert(w.every((v,k)=>Number.isInteger(v)&&v>=0&&v<sizes[c.ids[k]]))
				for(const j of c.rows)assert.equal(rows[j].terms.reduce((s,t)=>s+t.values[w[c.ids.indexOf(t.id)]],0n),rows[j].target)
			}
			for(const [k,id] of c.ids.entries()){
				const t=vars[id],support=c.support[k]
				assert.deepEqual(support,[...new Set(c.witnesses.map(w=>w[k]))].sort((a,b)=>a-b))
				if(t.kind!=='stem'||support.length===sizes[id])continue
				stats.narrowed++
				const owners=t.heads.map(i=>byId.get(heads.get(i)))
				if(!owners.length||!owners.every(h=>h&&['noteheadFull','noteheadHalf'].includes(h.cls)&&h.out.includes(stems.get(t.ref))))continue
				const fits=o=>owners.every(h=>{
					const marks=h.out.map(i=>byId.get(i))
					if(marks.some(n=>n.cls.startsWith('flag')))return false
					return o.hollow===(h.cls==='noteheadHalf')&&o.count===marks.filter(n=>n.cls==='beam').length&&!o.flag&&
						o.d===marks.filter(n=>n.cls==='augmentationDot'&&n.in.includes(h.id)).length
				})
				if(!t.choices.some(fits)){stats.priorExclusions++;continue}
				stats.checked++
				if(!support.some(i=>fits(t.choices[i]))){
					stats.excludedTruth++
					errors.push({page,stem:t.ref,heads:t.heads,support})
				}
			}
		}
	}
	console.log(stats)
	report.push({stats,conflicts,errors,intervals})
}
fs.writeFileSync(dir+'audit.json',JSON.stringify(report,null,'\t'))
