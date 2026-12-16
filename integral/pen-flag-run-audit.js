'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates}=require('./pen-flag-run')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const {voices}=require('./score-voice-identity')
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-shared-tip','pen-flag-run'].map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const counts={beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e,trace}
	})
	assert.deepEqual(voices('pen-shared-tip',page),voices('pen-flag-run',page))
	const r=b.data.relations,old=a.data.relations
	const added=r.signals.slice(old.signals.length)
	if(!added.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	for(const k of ['heads','stems','bars','headStem','flags','ledgers','dots'])assert.deepEqual(a.e[k],b.e[k],k)
	for(const k of ['beams','stemBeam']){
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	}
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	assert.equal(b.e.beams.found-a.e.beams.found,added.length)
	assert.equal(b.e.stemBeam.recalled-a.e.stemBeam.recalled,added.length)
	assert.equal(a.e.stemBeam.wrong,b.e.stemBeam.wrong)
	assert.equal(a.e.stemBeam.unverifiable,b.e.stemBeam.unverifiable)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),g=a.data.res.graph
	const prev=read('score-pen-shared-tip/'+page+'.evidence'),now=read('score-pen-flag-run/'+page+'.evidence')
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(b.trace.heads),stems=new Map(b.trace.stems)
	assert.equal(prev.length,now.length)
	for(const t of prev){
		const u=now.find(q=>q.stem===t.stem)
		if(!added.some(q=>q.stems.includes(t.stem)))assert.deepEqual(u,t)
		else for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
	const proofs=r.openFlagRuns.map(({beam,...p})=>p)
	assert.deepEqual(candidates(a.data,im),proofs)
	for(const p of r.openFlagRuns){
		const refs=new Map(b.trace.beams).get(p.beam)
		assert.equal(refs.length,1)
		const ref=byId.get(refs[0]),points=p.edges.flatMap(k=>g.edges[k].points)
		const hits=points.filter(([x,y])=>maskAt(ref,Math.round(x),Math.round(y))).length
		assert.equal(hits,points.length)
		assert.deepEqual(r.links.beamStem.filter(t=>t.beamId===p.beam).map(t=>t.stemId),[p.anchor])
		for(const id of p.stems){
			const event=now.find(t=>t.stem===id)
			assert(event.options.some(o=>o.count===1&&o.flagRun===p.anchor&&o.unlinked===Number(id!==p.anchor)&&!o.closedSupport))
			assert.equal(event.duration,null)
			assert(event.heads.every(k=>r.heads.find(h=>h.id===k).duration===null))
			for(const h of event.heads){
				const links=byId.get(heads.get(h)).out
				assert(links.includes(ref.id)&&links.includes(stems.get(id)))
			}
		}
		for(const t of p.contacts)assert(t.paper.length&&t.paper.every(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)]))
		for(const id of [...p.edges,p.tip.shaft,...p.contacts.map(t=>t.shaft)]){
			const copy={...im,v:im.v.slice()}
			for(const [x,y] of g.edges[id].points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.data,copy).some(q=>q.anchor===p.anchor))
		}
		const anchor=old.stems.find(s=>s.id===p.anchor),leaf=g.nodes[p.leaf]
		const [dx,dy]=old.frame.d
		const U=((anchor.freePoint[0]+leaf.x)*dx+(anchor.freePoint[1]+leaf.y)*dy)/2
		old.barlines.push({U,staves:[anchor.staff]})
		assert(!candidates(a.data,im).some(q=>q.anchor===p.anchor))
		old.barlines.pop()
		changes.push({page,ref:ref.id,hits,total:points.length,p})
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	old.stems.reverse()
	assert.deepEqual(candidates(a.data,im),proofs)
}
const [prior,current]=['shared-tip','flag-run'].map(d=>read('score-pen-'+d+'/evidence-audit'))
assert.equal(current.stats.excluded,0)
for(const t of current.absent)assert(prior.absent.some(q=>q.page===t.page&&q.stem===t.stem))
console.table(totals)
fs.writeFileSync(root+'integral-pen-flag-run/audit.json',JSON.stringify({totals,changes},null,'\t'))
