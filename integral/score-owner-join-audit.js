'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {compare}=require('./score-sequence-reference')
const {referenceBoundary}=require('./score-reference-boundary')
const stage='pen-row-contact',root='data/int-results/',dir=root+'score-'+stage+'/'
const read=k=>JSON.parse(fs.readFileSync(dir+k+'.json'))
const stats={rests:0,restGroups:0,pages:0,groups:0,lines:0,local:0,unique:0,uniqueHit:0,coherent:0,parallel:0,parallelGroups:0,
	solutions:0,equal:0,noneEqual:0,allLocal:0,joint:0,jointEqual:0,displaced:0,deferred:0}
const key=s=>[s.staff,...s.bars].join()
// Enumerate raw marginal products again without the voice partitioner.
// Check the complete set of solutions, including mismatched clocks.
function exhaustive(m,group,originals,rests){
	const ids=group.incidence.ids,choices=new Map(),assignments=[]
	const events=originals.flatMap(s=>s.events)
	const rows=m.rows.filter(r=>r.kind==='incidence'&&r.terms.some(t=>ids.includes(t.id)))
	function enumerate(i){
		if(i<ids.length){
			for(const pick of m.vars[ids[i]].retained){
				choices.set(ids[i],pick)
				enumerate(i+1)
			}
			return
		}
		if(events.some(j=>m.vars[j].choices[choices.get(j)].reading==='unassigned'))return
		if(rows.some(r=>r.terms.reduce((v,t)=>v+BigInt(t.values[choices.get(t.id)]),0n)!==BigInt(r.target)))return
		assignments.push(ids.map(t=>choices.get(t)).join())
	}
	enumerate(0)
	let products=[[]]
	for(const domain of group.domains)products=products.flatMap(a=>domain.lanes.map(k=>[...a,k]))
	const expected=[]
	for(const owners of products){
		const placed=originals.map(()=>[])
		for(const id of events){
			const i=group.domains.findIndex(t=>t.id===id)
			placed[i<0?originals.findIndex(s=>s.events.includes(id)):owners[i]].push(m.vars[id])
		}
		if(placed.some((list,k)=>list.length?list.some(a=>list.some(b=>a!==b&&a.lo<=b.hi&&b.lo<=a.hi)):
			rests.filter(t=>key(t)===key(originals[k])).length!==1))continue
		for(const a of assignments)expected.push(owners.join()+'/'+a)
	}
	const actual=group.solutions.map(q=>q.owners.join()+'/'+group.incidence.picks[q.choice].join())
	assert.deepEqual(actual.sort(),expected.sort())
}
const before=read('separated-local-audit')
const results=[],conflicts=[]
assert.equal(pages.length,15)
for(const page of pages){
	stats.pages++
	const review=read(page+'.review'),trial=review.ownerJoin,m=read(page+'.fill')
	const model=review.separated?.model||read(page+'.systemBars').model
	assert(trial.conditional&&!trial.reconstructed)
	const expected=model.blocked.filter(s=>s.open.some(t=>t.reason==='staff-choice'))
	const all=trial.groups.flatMap(t=>t.lines).concat(trial.deferred.flatMap(t=>t.intervals))
	assert.deepEqual(all.map(key).sort(),expected.map(key).sort())
	stats.deferred+=trial.deferred.flatMap(t=>t.intervals).length
	if(!trial.groups.length)continue
	const input=JSON.parse(fs.readFileSync(root+'integral-'+stage+'/'+page+'.json')),r=input.relations
	const trace={},evaluation=evalPage(page,root+'integral-'+stage,trace,{useInkPaths:true})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const U=n=>(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
	const separators=gt.nodes.filter(n=>n.cls==='measureSeparator')
	const marks=gt.nodes.filter(n=>/^(notehead|rest)/.test(n.cls))
	const boundaries=referenceBoundary({evaluation,separators,marks,gt,r,U})
	for(const [index,g] of trial.groups.entries()){
		stats.groups++
		const v={sides:g.lines}
		const checked=compare(input,trace,gt,m,v,v,{chords:true})
		const matches=g.lines.map((s,i)=>{
			assert(!before.reports.some(t=>t.page===page&&key(t)===key(s)))
			stats.lines++
			const hits=new Set(checked[i].matches.filter(q=>boundaries(s,q)&&q.ids.every((group,k)=>group.every(id=>
				String(duration(gt,id,m.unit))===s.readings[q.option].events[k].ticks))).map(q=>q.option))
			for(const reading of s.readings.filter(t=>t.measureRest)){
				const mark=reading.measureRest
				assert.equal(s.options[reading.option].ticks,null)
				assert.equal(reading.events.length,0)
				const bodies=mark.masses.map(id=>input.res.graph.masses[id])
				const rests=marks.filter(n=>n.cls==='restWhole'&&bodies.every(b=>b.lobes.every(h=>maskAt(n,Math.round(h.x),Math.round(h.y)))))
				assert.equal(rests.length,1)
				const staff=rests[0].out.filter(id=>gt.byId.get(id).cls==='staff')
				assert.equal(staff.length,1)
				assert(boundaries(s,{staff:staff[0],ids:[[rests[0].id]]}))
				stats.rests++
				hits.add(reading.option)
			}
			if(hits.size)stats.local++
			if(s.readings.length===1){
				stats.unique++
				if(hits.size)stats.uniqueHit++
			}
			return hits
		})
		const good=g.solutions.filter(q=>q.picks.every((k,i)=>matches[i].has(k)))
		const clock=trial.clocks.groups[index]
		for(const t of require('./score-owner-clock-audit').inspectClocks(m,g,clock,good,trace,gt))
			conflicts.push({page,...t})
		if(matches.every(t=>t.size))stats.allLocal++
		if(good.length)stats.joint++
		if(good.some(t=>t.requests.length))stats.restGroups++
		if(good.some(t=>t.compatible))stats.jointEqual++
		if(g.solutions.some(t=>t.compatible))stats.parallelGroups++
		else stats.noneEqual++
		const originals=g.lines.map(s=>expected.find(t=>key(t)===key(s)))
		exhaustive(m,g,originals,trial.rests)
		const inventory=originals.flatMap(s=>s.events).sort((a,b)=>a-b)
		const consistent=new Set(),equal=new Set(),displaced=new Set()
		for(const q of g.solutions){
			stats.solutions++
			const times=new Map(),placed=new Map(),choices=new Map(g.incidence.ids.map((id,j)=>[id,g.incidence.picks[q.choice][j]]))
			let compatible=true
			const silent=[]
			for(const [i,s] of g.lines.entries()){
				const seq=s.readings[q.picks[i]].events
				if(!seq.length){
					assert(s.readings[q.picks[i]].measureRest)
					silent.push(i)
					continue
				}
				let ticks=0n,prev=-Infinity
				for(const e of seq){
					assert(!placed.has(e.id))
					placed.set(e.id,i)
					const t=m.vars[e.id]
					assert(prev<t.lo)
					prev=t.hi
					assert.equal(choices.get(e.id),e.pick)
					assert.equal(BigInt(e.onset),ticks)
					assert.equal(e.ticks,t.choices[e.pick].ticks)
					ticks+=BigInt(e.ticks)
				}
				assert.equal(String(ticks),s.options[q.picks[i]].ticks)
				if(times.has(s.bars.join())&&times.get(s.bars.join())!==ticks)compatible=false
				times.set(s.bars.join(),ticks)
			}
			assert.deepEqual([...placed.keys()].sort((a,b)=>a-b),inventory)
			assert.deepEqual(q.requests,silent.map(lane=>({lane,target:compatible?times.get(g.lines[lane].bars.join())?.toString()??null:null})))
			if(silent.length&&compatible)compatible=null
			assert.equal(q.compatible,compatible)
			for(const [id,pick] of choices)assert(m.vars[id].retained.includes(pick))
			for(const row of m.rows.filter(t=>t.kind==='incidence'&&t.terms.some(a=>choices.has(a.id))))
				assert.equal(row.terms.reduce((sum,t)=>sum+BigInt(t.values[choices.get(t.id)]),0n),BigInt(row.target))
			for(const [j,t] of g.domains.entries()){
				assert.equal(placed.get(t.id),q.owners[j])
				assert(t.lanes.includes(q.owners[j]))
			}
			for(const [id,i] of placed)if(!g.domains.some(t=>t.id===id))assert(originals[i].events.includes(id))
			if(compatible)stats.equal++
			for(const [i,pick] of q.picks.entries())if(matches[i].has(pick)){
				if(compatible)equal.add(i)
				if(good.includes(q))consistent.add(i)
				if(g.domains.some((d,j)=>g.lines[q.owners[j]].staff!==d.original))displaced.add(i)
			}
		}
		stats.coherent+=consistent.size
		stats.parallel+=equal.size
		stats.displaced+=displaced.size
		results.push({page,keys:g.lines.map(key),counts:g.lines.map(s=>s.readings.length),hits:matches.map(t=>t.size),joint:good.length,equal:good.filter(q=>q.compatible).length})
	}
}
console.log(stats,JSON.stringify(conflicts))
fs.writeFileSync(dir+'owner-join-audit.json',JSON.stringify({stats,results,conflicts}))
