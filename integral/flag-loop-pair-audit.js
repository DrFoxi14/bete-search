'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('flag-loop-pair')
const root='data/int-results/'
const counts=stages.map(()=>({beams:0,total:0,fp:0,links:0,wrong:0,unverified:0,exact:0,ambiguous:0,wrongCount:0}))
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
		c.ambiguous+=s.beamCount.ambiguousWithTruth
		c.wrongCount+=s.beamCount.wrong
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))}
	})
	const prior=require('../'+root+'integral-rhythm-'+stages[0]+'/'+page+'.json')
	const result=require('../'+root+'integral-rhythm-'+name+'/'+page+'.json')
	assert.deepEqual(result.chords,prior.chords)
	assert.deepEqual(result.augmentation,prior.augmentation)
	for(const key of ['beamDomains','inkDomains'])for(const d of prior[key]){
		assert.deepEqual(result[key].find(q=>q.members.join()===d.members.join()),d)
	}
	const accepted=t=>t.groups.filter(g=>g.events.length)
	assert.deepEqual(accepted(result),accepted(prior))
	const signals=next.input.relations.signals.slice(old.input.relations.signals.length)
	assert.deepEqual(result.exterior,prior.exterior)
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
	assert.deepEqual(b,{...a,cond:{...a.cond,beams:b.cond.beams,stemBeam:b.cond.stemBeam},
		beams:b.beams,stemBeam:b.stemBeam})
	assert.deepEqual(b.beams.fp,a.beams.fp)
	assert.equal(b.stemBeam.wrong,a.stemBeam.wrong)
	assert.equal(b.stemBeam.unverifiable,a.stemBeam.unverifiable)
	assert.equal(b.beams.found-a.beams.found,2*signals.length)
	assert.equal(b.stemBeam.recalled-a.stemBeam.recalled,3*signals.length)
	const [x,y]=[a,b].map(e=>e.stemBeam.beamCount)
	assert.equal(y.exact,x.exact)
	assert.equal(x.wrong-y.wrong,2*signals.length)
	assert.equal(y.ambiguousWithTruth-x.ambiguousWithTruth,2*signals.length)
	const groups=result.groups.slice(prior.groups.length)
	assert.deepEqual(result,{...prior,groups:[...prior.groups,...groups]})
	assert.equal(groups.length,signals.length)
	for(const t of signals.reverse()){
		const {proof:p,before}=t,group=groups.pop(),ink=[]
		assert.deepEqual(group.members,sorted(t.stems))
		assert.deepEqual(group.issues,['competing-count','grindă-ambiguă',...(p.conflicts?['head-beam-conflict']:[]),'steag-ambiguu'])
		assert.deepEqual(group.events,[])
		if(p.conflicts){
			assert.deepEqual(t.endpointConflicts,p.conflicts)
			assert(t.endpointConflicts.includes(p.massStem))
			assert(t.flagAlternatives.length&&t.flagAlternatives.every(i=>r.signals[i].kind==='steag-ambiguu'))
			assert.deepEqual(t.heads.filter(i=>!H.has(i)),[p.head])
			assert(before.stems.some(s=>s.id===p.massStem&&s.heads.includes(p.head)))
		}else{
			assert.equal(r.signals[t.excludesSignal].kind,'steag-ambiguu')
			const flag=r.signals[t.excludesSignal]
			for(const id of p.records||[p.record])assert(flag.items.some(q=>q.id===id&&q.kind==='trăsătură'))
		}
		if(p.detached){
			const bridge=r.beams.find(b=>b.id===t.beams[0])
			assert(bridge.open&&bridge.detached.length)
			assert.deepEqual(bridge.detached,p.detached)
		}
		for(const id of t.beams){
			const refs=B.get(id),shared=B.get(t.beams[0])
			assert.equal(shared?.length,1)
			const other=refs.filter(i=>!shared.includes(i))
			const ref=id===t.beams[0]?shared[0]:other[0],n=byId.get(ref)
			if(id!==t.beams[0])assert.equal(other.length,1)
			if(refs.length!==1){
				assert(p.detached&&id===t.beams[1])
				assert.deepEqual(sorted(refs),sorted([ref,shared[0]]))
			}
			assert(!a.beams.foundIds.includes(ref)&&b.beams.foundIds.includes(ref))
			const beam=r.beams.find(q=>q.id===id)
			const owners=new Set(n.in.flatMap(i=>byId.get(i).out.filter(j=>byId.get(j).cls==='stem')))
			assert.deepEqual(sorted(owners),sorted(beam.stems.map(i=>S.get(i))))
			for(const owner of owners){
				const key=owner+':'+ref
				assert(!a.stemBeam.foundIds.includes(key)&&b.stemBeam.foundIds.includes(key))
			}
			const points=lines.find(l=>l.id===beam.lineId).points
			const hits=points.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length
			assert(hits)
			const item={ref,hits,total:points.length}
			if(refs.length>1){
				const common=byId.get(shared[0])
				const overlap=points.filter(([x,y])=>maskAt(common,Math.round(x),Math.round(y)))
				assert(overlap.length&&overlap.length<hits)
				assert(overlap.every(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
				item.sharedWith=common.id
				item.overlap=overlap.length
				item.exclusive=hits-overlap.length
			}
			ink.push(item)
		}
		for(const s of before.stems){
			const current=r.stems.find(q=>q.id===s.id)
			assert(current.alternatives.some(a=>a.beamCount===0))
			assert.equal(current.beamCount,current.beams.length)
			for(const i of current.heads){
				const h=r.heads.find(q=>q.id===i),n=byId.get(H.get(i))
				assert(h.hypothesis&&h.duration===null)
				if(p.conflicts&&i===p.head){
					assert.equal(n,undefined)
					assert(a.heads.fp.some(q=>q.id===i))
					continue
				}
				assert(n.out.includes(S.get(s.id)))
				assert.deepEqual(sorted(n.out.filter(i=>byId.get(i).cls==='beam')),sorted(new Set(current.beams.flatMap(i=>B.get(i)))))
			}
		}
		report.push({page,ink,conflicts:p.conflicts?.map(i=>S.get(i)),unmatched:p.head,members:group.members,detached:p.detached?.map(i=>S.get(i)),stems:t.stems.map(i=>S.get(i))})
		assert.equal(r.signals.pop(),t)
		assert.deepEqual(r.beamGroups.pop(),t.stems)
		for(const s of [...before.stems].reverse()){
			const j=r.stems.findIndex(q=>q.id===s.id)
			for(const id of [...r.stems[j].beams].reverse())
				assert.deepEqual(r.links.beamStem.pop(),{stemId:s.id,beamId:id,hypothesis:true,contact:s.id===p.massStem?'mass':id===t.beams[0]&&p.detached?.includes(s.id)?'detached':'joint'})
			r.stems[j]=s
		}
		for(const h of before.heads)r.heads[r.heads.findIndex(q=>q.id===h.id)]=h
		for(const id of [...t.beams].reverse())assert.equal(r.beams.pop().id,id)
		for(const oldRecord of before.records||[before.record]){
			const u=r.unexplained.find(q=>q.id===oldRecord.id&&q.kind==='trăsătură')
			assert.equal(u.touches.beams.pop(),t.beams[u.id===p.primaryRecord?0:1])
			assert.deepEqual(u,oldRecord)
		}
	}
	assert.deepEqual(next.input,old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report.flatMap(t=>t.ink))
