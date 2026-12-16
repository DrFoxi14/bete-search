'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('beam-tip-links')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const changes=[],counts=stages.map(()=>({recalled:0,wrong:0,unverifiable:0,exact:0,wrongCount:0}))
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		const c=counts[i]
		for(const k of ['recalled','wrong','unverifiable'])c[k]+=e.stemBeam[k]
		c.exact+=e.stemBeam.beamCount.exact
		c.wrongCount+=e.stemBeam.beamCount.wrong
		return {input:read(dir+'/'+page),trace,e}
	})
	const r=b.input.relations,old=a.input.relations
	assert.deepEqual(a.trace,b.trace)
	const S=new Map(a.trace.stems),B=new Map(a.trace.beams)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const expected=new Set(a.e.stemBeam.foundIds)
	const x=a.e.stemBeam,y=b.e.stemBeam
	const truth=id=>new Set(byId.get(S.get(id)).in.flatMap(i=>byId.get(i).out.filter(j=>byId.get(j).cls==='beam')))
	const tier=s=>{
		const count=truth(s.id).size
		const alts=s.alternatives.filter(t=>t.source!=='steag'&&t.beamCount!=null)
		return s.beamCount===count&&!alts.length?2:s.beamCount===count||alts.some(t=>t.beamCount===count)?1:0
	}
	while(r.signals.length>old.signals.length){
		const {source,proof,before}=r.signals.pop()
		assert.equal(source,name)
		for(const key of ['links','releases'])for(const q of proof[key]){
			const [beam]=B.get(q.beam),stem=S.get(q.stem),add=key==='links'
			assert.equal(B.get(q.beam).length,1)
			assert.equal(truth(q.stem).has(beam),add)
			assert.equal(r.links.beamStem.filter(t=>t.beamId===q.beam&&t.stemId===q.stem).length,+add)
			assert.equal(before.links.filter(t=>t.beamId===q.beam&&t.stemId===q.stem).length,+!add)
			assert.equal(r.stems.find(s=>s.id===q.stem).beams.includes(q.beam),add)
			assert.equal(r.beams.find(s=>s.id===q.beam).stems.includes(q.stem),add)
			if(add){
				assert(!expected.has(stem+':'+beam))
				expected.add(stem+':'+beam)
				x.recalled++
				x.ok++
			}else x.wrong--
			changes.push({page,stem,beam,action:key})
		}
		for(const s of before.sites){
			const next=r.stems.find(n=>n.id===s.id)
			if(S.has(s.id))assert(tier(next)>=tier(s))
			if(s.beamCount!==next.beamCount){
				assert.equal(truth(s.id).size,next.beamCount)
				assert(next.alternatives.some(t=>t.beamCount===s.beamCount))
			}
		}
		for(const h of before.heads)assert.equal(r.heads.find(q=>q.id===h.id).duration,null)
		for(const [list,items] of [[r.stems,before.sites],[r.beams,before.bars],[r.heads,before.heads]]){
			for(const t of items)list[list.findIndex(v=>v.id===t.id)]=t
		}
		r.links.beamStem=before.links
	}
	assert.deepEqual(expected,new Set(y.foundIds))
	x.foundIds=y.foundIds
	assert(x.beamCount.exact<=y.beamCount.exact&&x.beamCount.wrong>=y.beamCount.wrong)
	x.beamCount=y.beamCount
	assert(a.e.cond.stemBeam.recalled<=b.e.cond.stemBeam.recalled)
	a.e.cond.stemBeam.recalled=b.e.cond.stemBeam.recalled
	assert.deepEqual(a,b)
}
const [prior,next]=['bridge-path',name].map(k=>read('rhythm-census-'+k))
assert(next.sum.complete>prior.sum.complete)
assert.deepEqual(next.sum,{...prior.sum,complete:next.sum.complete})
for(const [i,t] of prior.reference.entries())if(t.complete)assert.deepEqual(next.reference[i],t)
for(const prefix of ['joint-audit-','beam-fill-audit-']){
	const [a,b]=['bridge-path',name].map(k=>read(prefix+k))
	for(const t of a.rows.filter(t=>t.status==='covered')){
		assert.deepEqual(b.rows.find(q=>q.page===t.page&&q.members.join()===t.members.join()),t)
	}
}
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,changes},null,'\t'))
console.log(counts,changes)
