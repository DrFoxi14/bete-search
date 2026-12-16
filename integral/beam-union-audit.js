'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {stages,name}=require('./beam-stages').select('beam-union')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const [old,next]=stages.map(s=>read('rhythm-census-'+s))
const report=[]
for(const page of pages){
	const [a,b]=stages.map(s=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		return {e,trace,input:read(dir+'/'+page)}
	})
	const r=b.input.relations,x=a.e,y=b.e
	const changes=r.signals.slice(a.input.relations.signals.length)
	const projected=c=>c.report.filter(g=>g.page===page&&!g.issues.length)
	assert.deepEqual(projected(old),projected(next))
	assert.deepEqual(a.trace.heads,b.trace.heads)
	assert.deepEqual(a.trace.stems,b.trace.stems)
	for(const t of changes.reverse()){
		assert.equal(r.signals.pop(),t)
		const {proof:p,before:v}=t
		assert.equal(t.kind,'grindă-ambiguă')
		const [id]=p.beams
		const refs=new Map(b.trace.beams).get(id)
		assert.equal(refs.length,1)
		for(const i of p.beams)assert.deepEqual(new Map(a.trace.beams).get(i),refs)
		const component=c=>c.reference.find(g=>g.page===page&&g.beams.includes(refs[0]))
		assert(!component(old).complete&&component(next).complete)
		const group=next.report.find(g=>g.page===page&&g.members.includes(p.stems[0]))
		assert(group.issues.includes(t.kind))
		assert.deepEqual(group.members,p.stems)
		for(const s of v.sites){
			const u=r.stems.find(w=>w.id===s.id)
			assert.deepEqual(u.beams,[id])
			assert.equal(u.beamCount,1)
			if(s.beamCount!==1){
				assert(u.alternatives.some(z=>z.beamCount===s.beamCount))
				const k='1→'+s.beamCount,c=x.stemBeam.beamCount
				assert(c.errs[k]>0)
				if(!--c.errs[k])delete c.errs[k]
				c.wrong--
				c.ambiguousWithTruth++
			}
			r.stems[r.stems.indexOf(u)]=s
		}
		const duplicates=v.fragments.flatMap(f=>f.stems).length-p.stems.length
		x.stemBeam.ok-=duplicates
		for(const counts of [x.beams,x.cond.beams])for(const k of ['tp','idsr'])counts[k]-=v.fragments.length-1
		const map=new Map([...r.beams,...v.fragments].map(f=>[f.id,f]))
		r.beams=v.order.map(i=>map.get(i))
		r.beamGroups=v.groups
		r.links.beamStem=v.links
		r.unexplained.find(u=>u.kind===p.owner.kind&&u.id===p.owner.id).touches.beams=v.touches
		report.push({page,ref:refs[0],members:p.stems,fragments:p.beams,duplicates,issues:group.issues})
	}
	assert.deepEqual(x.stemBeam.foundIds.sort(),y.stemBeam.foundIds.sort())
	assert.deepEqual(x.beams.foundIds.sort(),y.beams.foundIds.sort())
	assert.deepEqual(x,y)
	assert.deepEqual(a.input,b.input)
}
assert(report.length)
assert.equal(next.sum.complete,old.sum.complete+report.length)
for(const k of ['events','verified','unverified','projected','wrongValue','ambiguous','missing'])assert.equal(next.sum[k],old.sum[k])
fs.writeFileSync(root+name+'.json',JSON.stringify(report,null,'\t'))
console.log(report)
