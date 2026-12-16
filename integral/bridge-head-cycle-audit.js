'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const {stages,name}=require('./beam-stages').select('bridge-head-cycle')
const root='data/int-results/'
const counts=stages.map(()=>({heads:0,total:0,fp:0,links:0,wrong:0,unverified:0,ledgerFP:0,beams:0,beamFP:0,contacts:0,badContacts:0,unverifiedContacts:0,exact:0,ambiguous:0,wrongCount:0}))
const report=[]
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const c=counts[k],{heads:h,headStem:s}=e
		c.beams+=e.beams.found
		c.beamFP+=e.beams.fp.length
		c.contacts+=e.stemBeam.recalled
		c.badContacts+=e.stemBeam.wrong
		c.unverifiedContacts+=e.stemBeam.unverifiable
		c.exact+=e.stemBeam.beamCount.exact
		c.ambiguous+=e.stemBeam.beamCount.ambiguousWithTruth
		c.wrongCount+=e.stemBeam.beamCount.wrong
		c.ledgerFP+=e.ledgers.fp.length
		c.heads+=h.tpMain
		c.total+=h.gtMain
		c.fp+=h.fp.length
		c.links+=s.recalled
		c.wrong+=s.wrong
		c.unverified+=s.unverifiable
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8')),
			reading:require('../'+root+'integral-rhythm-'+stage+'/'+page+'.json')}
	})

	const r=next.input.relations,g=next.input.res.graph
	const signals=r.signals.slice(old.input.relations.signals.length)
	if(!signals.length){
		assert.deepEqual(next.reading,old.reading)
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(next.e,old.e)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	assert.deepEqual(next.trace,{...old.trace,heads:next.trace.heads,beams:next.trace.beams})
	for(const [id,ref] of old.trace.heads)assert.equal(H.get(id),ref)
	const a=old.e,b=next.e
	for(const i of a.headStem.foundIds)assert(b.headStem.foundIds.includes(i))
	const added=signals.length
	assert.equal(b.heads.tpMain-a.heads.tpMain,added)
	const retired=signals.map(t=>t.proof.old)

	assert(retired.every(id=>a.heads.fp.some(q=>q.id===id)))
	assert.deepEqual(b.heads.fp,a.heads.fp.filter(q=>!retired.includes(q.id)))
	assert.equal(b.headStem.recalled-a.headStem.recalled,added)
	assert.equal(b.headStem.wrong,a.headStem.wrong)
	assert.equal(a.headStem.unverifiable-b.headStem.unverifiable,retired.length)
	const fill=structuredClone(a.heads.fillConf)
	fill.noteheadFull['plin|gol']+=added
	assert.deepEqual(b.heads.fillConf,fill)
	const ledgers=signals.flatMap(t=>t.before.unexplained.filter(([,u])=>u.class==='linie-suplimentară'&&u.ledgerHeads?.includes(t.proof.old)).map(([,u])=>u.id))
	assert(ledgers.every(i=>a.ledgers.fp.some(q=>q.id===i)))
	assert.deepEqual(b.ledgers,{...a.ledgers,idsr:a.ledgers.idsr-ledgers.length,fp:a.ledgers.fp.filter(q=>!ledgers.includes(q.id))})
	const cond={...a.cond}
	for(const key of ['heads','headStem','beams','stemBeam','ledgers','fnWhy'])cond[key]=b.cond[key]
	assert.deepEqual(b,{...a,cond,heads:b.heads,headStem:b.headStem,beams:b.beams,stemBeam:b.stemBeam,ledgers:b.ledgers})
	const B=new Map(next.trace.beams)
	for(const [id,refs] of old.trace.beams)assert.deepEqual(B.get(id),refs)
	for(const key of ['beams','stemBeam'])for(const i of a[key].foundIds)assert(b[key].foundIds.includes(i))
	assert.deepEqual(b.beams.fp,a.beams.fp)
	for(const key of ['wrong','unverifiable'])assert.equal(b.stemBeam[key],a.stemBeam[key])
	assert.equal(b.beams.found-a.beams.found,2*added)
	assert.equal(b.stemBeam.recalled-a.stemBeam.recalled,3*added)
	const [x,y]=[a,b].map(e=>e.stemBeam.beamCount)
	assert.equal(y.exact,x.exact)
	assert.equal(x.wrong-y.wrong,2*added)
	assert.equal(y.ambiguousWithTruth-x.ambiguousWithTruth,2*added)
	const changed=group=>signals.some(t=>t.stems.some(i=>group.members.includes(i)))
	assert.deepEqual({...next.reading,groups:next.reading.groups.filter(q=>!changed(q))},old.reading)
	assert.equal(next.reading.groups.filter(changed).length,added)
	const overlap=(points,ref)=>{
		const hits=points.filter(([x,y])=>maskAt(ref,Math.round(x),Math.round(y))).length
		assert(hits)
		return {ref:ref.id,hits,total:points.length}
	}
	for(const t of signals){
		const p=t.proof,group=next.reading.groups.find(q=>q.members.includes(p.stem))
		assert.deepEqual(group.members,[...t.stems].sort((a,b)=>a-b))
		assert(group.issues.includes('grindă-ambiguă')&&group.issues.includes('steag-ambiguu')&&!group.events.length)
		assert.equal(r.signals[p.slot].kind,'steag-ambiguu')
		const h=r.heads.find(q=>q.stems.includes(p.replace)&&t.heads.includes(q.id)),ref=byId.get(H.get(h.id))
		assert(h.hypothesis&&h.duration===null&&h.alternatives[0].fill==='unresolved')
		assert.equal(ref.cls,'noteheadFull')
		assert(ref.out.includes(S.get(p.replace)))
		assert(maskAt(ref,Math.round(h.x),Math.round(h.y)))
		const [component]=connected(byId,[{head:ref.id,stem:S.get(p.replace)}])
		assert(!status(component,old.input.relations,old).complete)
		assert(status(component,r,next).complete)
		const ink=t.beams.map(id=>{
			const beam=r.beams.find(q=>q.id===id)
			assert.equal(B.get(id)?.length,1)
			const n=byId.get(B.get(id)[0])
			assert(!a.beams.foundIds.includes(n.id)&&b.beams.foundIds.includes(n.id))
			return overlap(next.input.res.lines.find(q=>q.id===beam.lineId).points,n)
		})
		for(const field of ['stems','heads','signals','unexplained','residual','disagree','headStem','accidentalHead']){
			const list=r.links[field]||r[field]
			assert(!list.some(q=>q.heads?.includes(p.old)||q.headId===p.old||q.touches?.heads?.includes(p.old)||
				q.ledgerHeads?.includes(p.old)||field==='heads'&&q.id===p.old))
		}
		report.push({page,ink,stems:t.stems.map(i=>S.get(i)),members:group.members,issues:group.issues,
			head:overlap(g.edges.find(e=>e.id===p.head).points,ref),owner:S.get(p.replace)})
	}
	for(const t of signals.reverse()){
		assert.equal(r.signals.pop(),t)
		assert.deepEqual(r.beamGroups.pop(),t.stems)
		for(const id of [...t.beams].reverse())assert.equal(r.beams.pop().id,id)
		for(const [stemId,beamId] of [[t.stems[1],t.beams[0]],[t.stems[0],t.beams[1]],[t.stems[0],t.beams[0]]])
			assert.deepEqual(r.links.beamStem.pop(),{stemId,beamId,hypothesis:true,contact:stemId===t.proof.peer?'mass':'joint'})
		for(const [field,items] of Object.entries(t.before))for(const [i,q] of items)(r.links[field]||r[field])[i]=q
	}
	assert.deepEqual(next.input,old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
