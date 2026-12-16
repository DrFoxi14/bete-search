'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('gap-chord')
const root='data/int-results/',report=[]
const counts=stages.map(()=>({found:0,duplicated:0,fp:0,correctCounts:0,wrongCounts:0}))
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace),c=counts[k]
		c.found+=e.stems.found
		c.duplicated+=e.stems.dup
		c.fp+=e.stems.fp.length
		c.correctCounts+=e.stemBeam.beamCount.exact
		c.wrongCounts+=e.stemBeam.beamCount.wrong
		const read=d=>JSON.parse(fs.readFileSync(d+'/'+page+'.json','utf8'))
		return {trace,e,input:read(dir),rhythm:read(root+'integral-rhythm-'+stage)}
	})
	assert.deepEqual(next.rhythm,old.rhythm)
	const {relations:r}=next.input,a=old.e,b=next.e
	const changes=r.signals.slice(old.input.relations.signals.length)
	if(!changes.length){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(b,a)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems),prior=new Map(old.trace.stems)
	for(const t of changes.reverse()){
		assert.equal(r.signals.pop(),t)
		const p=t.proof,ref=S.get(p.keep),heads=p.heads.map(i=>H.get(i))
		assert.equal(ref,prior.get(p.keep))
		assert.equal(ref,prior.get(p.drop))
		assert(!S.has(p.drop))
		assert.deepEqual(new Set(heads),new Set(byId.get(ref).in.filter(i=>byId.get(i).cls.startsWith('notehead'))))
		for(const id of p.heads){
			const h=r.heads.find(q=>q.id===id)
			assert(h.hypothesis&&h.duration===null)
			assert.deepEqual(h.stems,[p.keep])
		}
		for(const q of r.signals.filter(q=>q.kind==='steag-ambiguu'&&q.stems.includes(p.keep)))assert.deepEqual(q.heads,p.heads)
		for(const u of [...r.unexplained,...r.residual,...r.disagree]){
			assert(!u.touches?.stems?.includes(p.drop)&&!u.stemContacts?.some(z=>z.stem===p.drop))
		}
		report.push({page,ref,heads,flags:heads.map(i=>byId.get(i).out.filter(j=>byId.get(j).cls.startsWith('flag')))})
		prior.delete(p.drop)
		r.stems=r.stems.filter(s=>s.id!==p.keep)
		for(const [field,entries] of Object.entries(t.before)){
			const list=r.links[field]||r[field]
			for(const [i,v] of entries)if(field==='stems')list.splice(i,0,v)
			else list[i]=v
		}
	}
	assert.deepEqual(next.trace,{...old.trace,stems:[...prior]})
	assert.deepEqual(next.input,old.input)
	const n=changes.length,c=a.stemBeam.beamCount
	assert.deepEqual(b,{...a,stems:{...a.stems,idsr:a.stems.idsr-n,tp:a.stems.tp-n,dup:a.stems.dup-n},
		stemBeam:{...a.stemBeam,beamCount:{...c,n:c.n-n,exact:c.exact-n}},cond:{...a.cond,stems:b.cond.stems}})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
