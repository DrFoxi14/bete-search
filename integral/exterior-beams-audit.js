'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('exterior-beams')
const root='data/int-results/'
const counts=stages.map(()=>({beams:0,total:0,fp:0,links:0,wrong:0,unverified:0,exact:0,wrongCount:0}))
const report=[]
const sorted=a=>[...a].sort((a,b)=>a-b)
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const c=counts[k],{beams:b,stemBeam:s}=e
		c.beams+=b.found
		c.total+=b.gt
		c.fp+=b.fp.length
		c.links+=s.recalled
		c.wrong+=s.wrong
		c.unverified+=s.unverifiable
		c.exact+=s.beamCount.exact
		c.wrongCount+=s.beamCount.wrong
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))}
	})
	const prior=require('../'+root+'integral-rhythm-fill-chords/'+page+'.json')
	const result=require('../'+root+'integral-rhythm-'+name+'/'+page+'.json')
	assert.deepEqual(result.chords,prior.chords)
	const accepted=t=>t.groups.filter(g=>g.events.length)
	assert.deepEqual(accepted(result),accepted(prior))
	const signals=next.input.relations.signals.slice(old.input.relations.signals.length)
	assert.equal(signals.length,result.exterior.length)
	if(!signals.length){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(next.e,old.e)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {relations:r,res:{lines}}=next.input
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems),B=new Map(next.trace.beams)
	assert.deepEqual(next.trace,{...old.trace,beams:next.trace.beams})
	for(const [id,refs] of old.trace.beams)assert.deepEqual(B.get(id),refs)
	const a=old.e,b=next.e
	for(const k of ['beams','stemBeam'])for(const i of a[k].foundIds)assert(b[k].foundIds.includes(i))
	for(const fp of b.beams.fp)assert(a.beams.fp.some(q=>q.id===fp.id&&q.src===fp.src))
	assert(b.stemBeam.wrong<=a.stemBeam.wrong&&b.stemBeam.unverifiable<=a.stemBeam.unverifiable)
	assert(b.stemBeam.beamCount.wrong<=a.stemBeam.beamCount.wrong)
	const fn=e=>e.heads.fn.map(({why,own,...rest})=>rest)
	assert.deepEqual(fn(a),fn(b))
	assert.deepEqual(b,{...a,heads:{...a.heads,fn:b.heads.fn},ledgers:{...a.ledgers,missOwner:b.ledgers.missOwner},
		cond:{...a.cond,fnWhy:b.cond.fnWhy,beams:b.cond.beams,stemBeam:b.cond.stemBeam},
		beams:b.beams,stemBeam:b.stemBeam,coreFP:b.coreFP})
	const added=[]
	for(const t of signals){
		for(const [i,previous] of t.before.branchConflicts||[]){
			assert.deepEqual(previous,old.input.relations.signals[i])
			const live=r.signals[i]
			assert(previous.competingBeams.includes(t.proof.prior))
			assert(!live.competingBeams.includes(t.proof.prior))
			const arm=live.proof.proof
			assert(!t.proof.lines.includes(arm.branchLine))
			assert(!arm.edges.some(e=>t.proof.route.includes(e)))
			assert.deepEqual(arm.competingBeams,live.competingBeams)
		}
		const reading=result.exterior.find(u=>u.parts.some(p=>p.stem===t.stems[0]))
		assert(reading&&reading.status==='conditional'&&reading.duration===null&&reading.fill==='plin')
		const ink=[],missing=[]
		for(const id of t.beams){
			assert.equal(B.get(id)?.length,1)
			const [ref]=B.get(id),n=byId.get(ref)
			assert(!a.beams.foundIds.includes(ref)&&!added.includes(ref))
			added.push(ref)
			const beam=r.beams.find(b=>b.id===id)
			for(const line of beam.lineIds){
				const points=lines.find(l=>l.id===line).points.map(p=>p.map(Math.round))
				const hits=points.filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
				assert(hits)
				ink.push({ref,line,hits,total:points.length})
			}
			const owners=new Set(n.in.flatMap(i=>byId.get(i).out.filter(j=>byId.get(j).cls==='stem')))
			assert.deepEqual(sorted(owners),sorted(beam.stems.map(i=>S.get(i))))
		}
		for(const p of reading.parts){
			const stem=byId.get(S.get(p.stem))
			const owners=stem.in.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
			const refs=p.heads.map(i=>H.get(i))
			assert(refs.every(id=>owners.some(n=>n.id===id)))
			for(const n of owners){
				assert.equal(n.cls,'noteheadFull')
				assert.deepEqual(sorted(n.out.filter(i=>byId.get(i).cls==='beam')),sorted(p.beams.flatMap(i=>B.get(i))))
				if(!refs.includes(n.id))missing.push(n.id)
			}
		}
		report.push({page,ink,missing,reading})
	}
	assert.equal(b.beams.found-a.beams.found,added.length)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report.map(t=>t.missing))
