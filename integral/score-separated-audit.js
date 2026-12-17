'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const stage='pen-row-contact',root='data/int-results/',dir=root+'score-'+stage+'/'
const read=k=>JSON.parse(fs.readFileSync(dir+k+'.json'))
const base=read('system-bars-local-audit'),trial=read('separated-local-audit')
const key=t=>[t.staff,...t.bars].join('/')
const reports=a=>new Map(a.reports.map(t=>[t.page+'/'+key(t),t]))
const old=reports(base),next=reports(trial)
assert.equal(pages.length,15)
assert.equal(old.size,base.reports.length)
assert.equal(next.size,trial.reports.length)
for(const [id,t] of old){
	const q=next.get(id)
	assert.deepEqual(q.local,t.local)
	for(const k of ['parallel','uniform'])if(t[k].hit)assert(q[k].hit)
}
const stats={pages:0,expanded:0,bounds:0,newSides:0,matched:0,only:0,onlyMatched:0,uniformConflict:0,conflictHit:0,conflictWrongOnly:0,parallelConflict:0,repeated:0}
for(const page of pages){
	stats.pages++
	const review=read(page+'.review'),t=review.separated
	if(!t)continue
	stats.expanded++
	const m=read(page+'.fill'),system=read(page+'.systemBars'),r=JSON.parse(fs.readFileSync(root+'integral-'+stage+'/'+page+'.json')).relations
	assert(t.conditional&&!t.reconstructed&&t.model.conditional&&!t.model.reconstructed)
	const sides=new Map(t.model.sides.map(s=>[key(s),s]))
	for(const s of system.model.sides)assert.deepEqual(sides.get(key(s)),s)
	assert.equal(t.audit.length,t.model.sides.length-system.model.sides.length)
	assert.equal(t.audit.length,new Set(t.audit.map(q=>q.index)).size)
	for(const b of t.bounds){
		stats.bounds++
		const claim=m.open[b.index],v=m.vars[b.id]
		assert.equal(claim.range,null)
		assert.equal(v.kind,'stem')
		assert.equal(v.ref,claim.ref)
		assert.deepEqual(b.component,m.independent.find(c=>c.ids.includes(b.id)).ids)
		for(const id of b.component){
			const q=m.vars[id],item=(q.kind==='stem'?r.stems:r.beams).find(u=>u.id===q.ref)
			for(const [x,y] of [[item.x1,item.y1],[item.x2,item.y2],...item.inkPath?.pixels||[]]){
				const u=x*r.frame.d[0]+y*r.frame.d[1]
				assert(b.range[0]<=u&&u<=b.range[1])
			}
		}
	}
	for(const a of t.audit){
		stats.newSides++
		const s=t.model.sides[a.index],prior=system.model.blocked.find(q=>key(q)===key(s))
		assert.equal(a.certified,false)
		assert.deepEqual(a.open,prior.open)
		assert.deepEqual(a.originalReasons,prior.reasons)
		assert(a.originalReasons.includes('open-ownership'))
		const [lo,hi]=s.bars.map(i=>r.barlines.find(b=>b.id===i).U)
		for(const b of t.bounds.filter(b=>m.open[b.index].staff===s.staff)){
			assert(b.range[1]<lo||hi<b.range[0])
			assert(!s.events.includes(b.id))
		}
		const {hit,readings}=next.get(page+'/'+key(s)).local
		if(hit)stats.matched++
		if(readings===1){
			stats.only++
			if(hit)stats.onlyMatched++
		}
		if(a.parallelConflict)stats.parallelConflict++
		if(a.uniformConflict){
			stats.uniformConflict++
			if(hit)stats.conflictHit++
			if(!hit&&readings===1)stats.conflictWrongOnly++
		}
	}
	for(const side of t.triplets.sides)for(const reading of side.readings)for(const variant of reading.variants){
		for(const i of variant.marks){
			const mark=t.triplets.marks[i]
			if(!mark.neighbors.length)continue
			stats.repeated++
			const a=t.model.sides[side.index]
			assert(reading.witnesses.some(w=>{
				if(w.mark!==i)return false
				const b=t.model.sides[w.side],peer=t.triplets.marks[w.peer]
				const x=a.readings[reading.option].events,y=b.readings[w.option].events
				const pos=(v,q)=>v.findIndex(e=>m.vars[e.id].kind==='stem'&&q.stems.includes(m.vars[e.id].ref))
				return a.staff===b.staff&&(a.bars[1]===b.bars[0]||a.bars[0]===b.bars[1])&&
					!peer.neighbors.length&&peer.pixel!==mark.pixel&&pos(x,mark)===pos(y,peer)&&
					x.map(e=>e.ticks).join()===y.map(e=>e.ticks).join()&&
					t.triplets.sides.find(z=>z.index===w.side).readings[w.option].variants.some(q=>q.marks.includes(w.peer))
			}))
		}
	}
}
assert.equal(stats.newSides,next.size-old.size)
assert.equal(trial.results['all-local'].available,base.results['all-local'].available+stats.matched)
console.log(stats)
