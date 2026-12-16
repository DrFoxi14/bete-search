'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const {stages,name}=require('./beam-stages').select('beam-end-chords')
const root='data/int-results/'
const counts=stages.map(()=>({heads:0,total:0,fp:0,links:0,wrong:0,unverified:0,ledgerFP:0}))
const report=[],groups=[]
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const c=counts[k],{heads:h,headStem:s}=e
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
	assert.deepEqual(next.reading,old.reading)
	const r=next.input.relations,g=next.input.res.graph
	const signals=r.signals.slice(old.input.relations.signals.length)
	if(!signals.length){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(next.e,old.e)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	assert.deepEqual(next.trace,{...old.trace,heads:next.trace.heads})
	for(const [id,ref] of old.trace.heads)assert.equal(H.get(id),ref)
	const a=old.e,b=next.e
	for(const i of a.headStem.foundIds)assert(b.headStem.foundIds.includes(i))
	const added=signals.flatMap(t=>t.heads).length
	assert.equal(b.heads.tpMain-a.heads.tpMain,added)
	const retired=signals.map(t=>t.proof.old)
	assert.equal(added,2*retired.length)
	assert(retired.every(id=>a.heads.fp.some(q=>q.id===id)))
	assert.deepEqual(b.heads.fp,a.heads.fp.filter(q=>!retired.includes(q.id)))
	assert.equal(b.headStem.recalled-a.headStem.recalled,added)
	assert.equal(b.headStem.wrong,a.headStem.wrong)
	assert.equal(a.headStem.unverifiable-b.headStem.unverifiable,retired.length)
	const fill=structuredClone(a.heads.fillConf)
	fill.noteheadFull['plin|gol']+=added
	assert.deepEqual(b.heads.fillConf,fill)
	assert.deepEqual(b,{...a,heads:b.heads,headStem:b.headStem,
		cond:{...a.cond,heads:b.cond.heads,headStem:b.cond.headStem,fnWhy:b.cond.fnWhy}})
	const targets=[]
	const overlap=(edges,n)=>{
		const points=edges.flatMap(i=>g.edges.find(e=>e.id===i).points.map(p=>p.map(Math.round)))
		const hits=points.filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
		assert(hits)
		return {hits,total:points.length}
	}
	for(const t of signals){
		for(const [k,id] of t.heads.entries()){
			const h=r.heads.find(q=>q.id===id),ref=byId.get(H.get(id)),stem=S.get(t.stems[k])
			assert(h.hypothesis&&h.duration===null&&h.alternatives[0].fill==='unresolved')
			assert.equal(ref.cls,'noteheadFull')
			assert(ref.out.includes(stem))
			assert(h.x>=ref.left&&h.x<ref.left+ref.w&&h.y>=ref.top&&h.y<ref.top+ref.h)
			targets.push({head:ref.id,stem})
			report.push({page,id,ref:ref.id,stem,...overlap(t.proof.parts[k].body,ref)})
		}
		const group=next.reading.groups.find(g=>g.members.includes(t.stems[0]))
		assert(group.issues.includes('head-beam-conflict')&&!group.events.length)
		for(const part of t.proof.parts){
			const s=r.stems.find(s=>s.id===part.stem)
			if(part.role==='terminal'){
				const {x,y}=g.nodes[part.port]
				assert.deepEqual(s.freePoint,[x,y])
				assert.equal(s.dir,null)
				assert(!r.links.headStem.some(q=>q.stemId===s.id&&q.end!=null))
			}
		}
		for(const field of ['stems','heads','signals','unexplained','residual','disagree','headStem','accidentalHead']){
			const list=r.links[field]||r[field],id=t.proof.old
			assert(!list.some(q=>q.heads?.includes(id)||q.headId===id||q.touches?.heads?.includes(id)||
				q.ledgerHeads?.includes(id)||field==='heads'&&q.id===id))
		}
	}
	for(const component of connected(byId,targets)){
		assert(!status(component,old.input.relations,old).complete)
		assert(status(component,r,next).complete)
		for(const id of component.heads)assert.equal(byId.get(id).cls,'noteheadFull')
		groups.push({page,heads:component.heads,stems:component.stems,beams:component.beams})
	}
	for(const t of signals.reverse()){
		assert.equal(r.signals.pop(),t)
		const {before,proof:p}=t
		for(const field of ['heads','headStem']){
			const list=r.links[field]||r[field]
			const removed=list.splice(-t.heads.length)
			assert.deepEqual(new Set(removed.map(q=>q.headId??q.id)),new Set(t.heads))
			for(const [i,q] of before[field]){
				if((q.headId??q.id)===p.old)list.splice(i,0,q)
				else list[i]=q
			}
		}
		for(const field of ['stems','signals','unexplained','residual','disagree'])
			for(const [i,q] of before[field])r[field][i]=q
	}
	assert.deepEqual(next.input,old.input)
}
assert(report.length&&groups.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report,groups},null,2))
console.log(counts,report,groups)
