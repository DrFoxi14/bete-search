'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('flag-conflicts')
const root='data/int-results/',report=[]
const counts=stages.map(()=>({found:0,fp:0,stemOk:0,levelOk:0,groups:0,events:0}))
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const read=d=>JSON.parse(fs.readFileSync(d+'/'+page+'.json','utf8'))
		const rhythm=read(root+'integral-rhythm-'+stage)
		for(const key of ['found','fp','stemOk','levelOk'])counts[k][key]+=e.flags[key]
		for(const q of rhythm.groups)if(q.events.length){
			counts[k].groups++
			counts[k].events+=q.events.length
		}
		return {trace,e,input:read(dir),rhythm}
	})
	const {beamDomains,inkDomains,...projection}=next.rhythm
	assert.deepEqual(inkDomains,require('./beam-domains').domains(next.input.relations,projection.groups,inkDomains.flatMap(d=>d.paths)))
	assert.deepEqual(beamDomains,require('./beam-domains').domains(next.input.relations,projection.groups))
	next.rhythm=projection
	assert.deepEqual(next.trace,old.trace)
	const {relations:r}=next.input,a=old.e,b=next.e
	const changes=r.signals.filter(t=>t.kind==='steag-incompatibil-cu-grupul')
	if(!changes.length){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(next.rhythm,old.rhythm)
		assert.deepEqual(b,a)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems),B=new Map(next.trace.beams)
	const updated=structuredClone(old.rhythm)
	for(const t of changes){
		const p=t.proof,{signal,stem,heads}=t.before
		assert.equal(signal.kind,'steag-ambiguu')
		const group=updated.groups.find(q=>q.members.includes(p.stem))
		assert.deepEqual(group.members,p.group)
		assert(group.issues.includes('steag-ambiguu')&&!group.events.length)
		const remove=issues=>issues.filter(q=>q!=='steag-ambiguu')
		group.issues=remove(group.issues)
		for(const q of updated.exterior)if(q.parts.some(a=>a.stem===p.stem))q.issues=remove(q.issues)
		const live=next.rhythm.groups.find(q=>q.members.includes(p.stem))
		if(!group.issues.length){
			assert.equal(live.events.length,p.group.length)
			group.events=live.events
		}
		for(const i of p.group){
			const s=r.stems.find(s=>s.id===i),ref=byId.get(S.get(i))
			const expected=ref.in.filter(j=>byId.get(j).cls.startsWith('notehead'))
			assert.deepEqual(new Set(s.heads.map(h=>H.get(h))),new Set(expected))
			for(const j of expected){
				const n=byId.get(j)
				assert.equal(n.cls,'noteheadFull')
				assert(!n.out.some(k=>byId.get(k).cls.startsWith('flag')))
				assert.deepEqual(new Set(n.out.filter(k=>byId.get(k).cls==='beam')),new Set(s.beams.flatMap(k=>B.get(k))))
			}
		}
		report.push({page,ref:S.get(p.stem),reason:p.reason,members:p.group,events:live.events.length,issues:live.issues})
		r.signals[p.index]=signal
		r.stems[r.stems.findIndex(s=>s.id===stem.id)]=stem
		for(const h of heads){
			const i=r.heads.findIndex(q=>q.id===h.id)
			assert(r.heads[i].duration===null&&r.heads[i].hypothesis)
			r.heads[i]=h
		}
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.rhythm,updated)
	const n=changes.length
	for(const [k,v] of Object.entries(b.flags.fpSrc))assert(v<=a.flags.fpSrc[k])
	assert.deepEqual(b,{...a,flags:{...a.flags,hyp:a.flags.hyp-n,fp:a.flags.fp-n,fpSrc:b.flags.fpSrc},
		cond:{...a.cond,flagsOnOk:b.cond.flagsOnOk}})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
