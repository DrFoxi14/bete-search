'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('gap-fork')
const root='data/int-results/',report=[]
const counts=stages.map(()=>({heads:0,small:0,totalSmall:0,fp:0,links:0,wrong:0,unverified:0}))
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace),c=counts[k]
		c.heads+=e.heads.tpMain
		c.small+=e.heads.tpSmall
		c.totalSmall+=e.heads.gtSmall
		c.fp+=e.heads.fp.length
		c.links+=e.headStem.recalled
		c.wrong+=e.headStem.wrong
		c.unverified+=e.headStem.unverifiable
		const read=d=>JSON.parse(fs.readFileSync(d+'/'+page+'.json','utf8'))
		return {trace,e,input:read(dir),rhythm:read(root+'integral-rhythm-'+stage)}
	})
	for(const k of ['chords','exterior'])assert.deepEqual(next.rhythm[k],old.rhythm[k])
	const accepted=t=>t.rhythm.groups.filter(g=>g.events.length)
	assert.deepEqual(accepted(next),accepted(old))
	const {relations:r,res:{graph:g}}=next.input
	const kind=name==='gap-interval'?'masă-în-interval':name==='gap-row'?'ramură-pe-portativ':name==='gap-mass'?'masă-între-fragmente':'ramură-pe-linie-suplimentară'
	const signals=r.signals.filter(t=>t.kind===kind)
	const a=old.e,b=next.e
	if(!signals.length){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	assert.deepEqual(next.trace,{...old.trace,heads:next.trace.heads})
	for(const [id,ref] of old.trace.heads)assert.equal(H.get(id),ref)
	const removed=new Set()
	let small=0
	for(const t of signals){
		const p=t.proof,h=r.heads.find(q=>q.id===p.head),n=byId.get(H.get(p.head))
		assert(n.out.includes(S.get(p.stem)))
		assert(h.hypothesis&&h.duration===null&&h.alternatives[0].fill==='unresolved')
		const fp=a.heads.fp.find(q=>q.id===p.head)
		assert(fp)
		removed.add(fp.gt)
		if(p.peer!=null)assert.equal(S.get(p.peer),S.get(p.stem))
		if(p.neighbors){
			const refs=new Map(next.trace.beams).get(p.beam)
			assert(refs?.length&&refs.every(i=>n.out.includes(i)))
			for(const neighbor of p.neighbors){
				const owner=byId.get(S.get(neighbor))
				assert(owner.in.some(i=>byId.get(i).out.some(j=>refs.includes(j))))
			}
		}
		const points=p.mass!=null?require('./gap-mass').pixels(g.masses[p.mass]):p.body.flatMap(i=>g.edges.find(e=>e.id===i).points)
		const hits=points.map(pt=>pt.map(Math.round)).filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
		assert(hits)
		if(n.cls==='noteheadFullSmall')small++
		report.push({page,cls:n.cls,ref:n.id,prior:fp,hits,total:points.length})
		if(p.staffChoices){
			const i=r.signals.findIndex(q=>q.kind==='portativ-ambiguu'&&q.heads?.includes(h.id))
			const q=r.signals[i]
			assert.equal(h.staff,null)
			assert.deepEqual(h.staffChoices,t.before.staff.staves)
			assert.deepEqual(q.staves,t.before.staff.staves)
			assert.deepEqual(q.readings,t.before.staff.readings)
			assert.equal(q.contactRow,p.level)
			assert(!q.given&&!q.alternatives&&h.pos==null)
			r.signals[i]=t.before.staff
		}
		r.heads[r.heads.indexOf(h)]=t.before.head
		r.links.headStem[r.links.headStem.findIndex(q=>q.headId===p.head)]=t.before.link
		r.signals[r.signals.indexOf(t)]=t.before.signal
		for(const u of t.before.records)r.unexplained[r.unexplained.findIndex(q=>q.kind===u.kind&&q.id===u.id)]=u
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(b.heads.fp,a.heads.fp.filter(q=>!signals.some(t=>t.proof.head===q.id)))
	assert.equal(b.heads.tpMain-a.heads.tpMain,signals.length-small)
	assert.equal(b.heads.tpSmall-a.heads.tpSmall,small)
	assert.equal(b.headStem.ok-a.headStem.ok,signals.length)
	assert.equal(b.headStem.recalled-a.headStem.recalled,signals.length-small)
	assert.equal(a.headStem.unverifiable-b.headStem.unverifiable,signals.length)
	assert.equal(b.headStem.wrong,a.headStem.wrong)
	for(const id of a.headStem.foundIds)assert(b.headStem.foundIds.includes(id))
	const other=e=>e.cannib.filter(q=>!removed.has(q.id))
	assert.deepEqual(other(a),other(b))
	for(const q of b.cannib)if(removed.has(q.id))assert.equal(q.eaten,null)
	assert.deepEqual(b,{...a,heads:b.heads,headStem:b.headStem,cannib:b.cannib,
		cond:{...a.cond,heads:b.cond.heads,headStem:b.cond.headStem,fnWhy:b.cond.fnWhy,cannib:b.cond.cannib}})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
