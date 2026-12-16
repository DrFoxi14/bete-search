'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('beam-open-cell')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const [old,next]=stages.map(s=>read('rhythm-census-'+s))
const counts=s=>new Set([s.beamCount,...(s.alternatives||[]).map(t=>t.beamCount)])
const report=[]
for(const page of pages){
	const [a,b]=stages.map(s=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		return {e,trace,input:read(dir+'/'+page),rhythm:read('integral-rhythm-'+s+'/'+page)}
	})
	assert.deepEqual(a.trace,b.trace)
	const r=b.input.relations,g=b.input.res.graph
	const changes=r.signals.slice(a.input.relations.signals.length)
	for(const t of changes.reverse()){
		assert.equal(r.signals.pop(),t)
		assert.equal(t.source,name)
		assert(t.hypothesis&&t.kind==='grindă-ambiguă')
		const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const p=t.proof,B=new Map(b.trace.beams),H=new Map(b.trace.heads)
		const coverage=[]
		for(const [id,edges] of [[p.outer,p.lower.edges],[p.upper.beam,p.upper.route]]){
			const refs=B.get(id)
			assert.equal(refs.length,1)
			const [ref]=refs
			const component=c=>c.reference.find(g=>g.page===page&&g.beams.includes(ref))
			assert(!component(old).complete&&component(next).complete)
			const pts=edges.flatMap(i=>g.edges.find(e=>e.id===i).points)
			const hits=pts.filter(([x,y])=>maskAt(byId.get(ref),Math.round(x),Math.round(y))).length
			assert(hits)
			coverage.push({ref,hits,total:pts.length})
		}
		const same=g=>g.members.join()===t.stems.join()
		const before=a.rhythm.groups.find(same),after=b.rhythm.groups.find(same)
		assert(before.issues.includes('count-disagreement')&&after.issues.includes(t.kind))
		assert(!before.events.length&&!after.events.length)
		b.rhythm.groups[b.rhythm.groups.indexOf(after)]=before
		for(const s of t.before){
			const i=r.stems.findIndex(q=>q.id===s.id),site=r.stems[i]
			const truth=site.beams.length
			assert.equal(site.beamCount,truth)
			for(const h of site.heads){
				const ids=byId.get(H.get(h)).out.filter(i=>byId.get(i).cls==='beam')
				assert.deepEqual(new Set(ids),new Set(site.beams.flatMap(j=>B.get(j))))
			}
			assert.deepEqual(counts(site),new Set([...counts(s),truth]))
			if(!counts(s).has(truth)){
				const k=truth+'→'+s.beamCount,c=a.e.stemBeam.beamCount
				assert(c.errs[k]>0)
				if(!--c.errs[k])delete c.errs[k]
				c.wrong--
				c.ambiguousWithTruth++
			}
			r.stems[i]=s
		}
		report.push({page,coverage,stems:p.stems,tip:p.tip,leaf:p.leaf})
	}
	assert.deepEqual(a,b)
}
assert(report.length)
assert.deepEqual(next.sum,{...old.sum,complete:old.sum.complete+report.length})
fs.writeFileSync(root+name+'.json',JSON.stringify(report,null,'\t'))
console.log(report)
