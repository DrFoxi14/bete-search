'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const {duration}=require('./score-duration-reference')
const {source:dir,dir:input}=require('./score-source')
const out=input+'coexist/'
const unsynchronized=[],uniformTrials=[],reports=[],seen=new Set()
const compareInk=process.argv.includes('--compare-ink')
const duplicates=[],discrepancies=[],rawSeen=new Set()
let appearances=0,pending=0
assert.equal(pages.length,15)
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(input+page+'.'+k+'.json'))
	const d=JSON.parse(fs.readFileSync(dir+'/'+page+'.json')),trace={flagLinks:[]}
	evalPage(page,dir,trace,{useInkPaths:true})
	const raw=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const view=compareInk?require('./score-ink-reference').distinctDots(raw):null
	const gt=view?.reference||raw
	if(view)for(const t of view.duplicates)duplicates.push({page,...t})
	const m=read('fill'),v=read('voices'),o=read('ordered')
	const data=JSON.parse(fs.readFileSync(out+page+'.json'))
	assert(data.conditional&&!data.reconstructed)
	assert.equal(data.chains.length,v.timeline.chains.length)
	const covered=[...v.timeline.unresolved,...data.chains.flatMap(t=>t.ids)]
	assert.deepEqual(covered.sort((a,b)=>a-b),v.systems.map((_,i)=>i))
	for(const id of v.timeline.unresolved){
		const system=v.systems[id]
		assert.equal(system.common.length,0)
		unsynchronized.push({page,id,bars:system.bars,staves:system.sides.map(i=>v.sides[i].staff)})
	}
	for(const [k,c] of data.chains.entries()){
		const chain=v.timeline.chains[k]
		assert.deepEqual(c.ids,chain.ids)
		assert.deepEqual([...c.pending,...c.readings.map(t=>t.id)].sort(),[...chain.ids].sort())
		pending+=c.pending.length
		assert.deepEqual(c.diagnostics.map(t=>t.id),c.pending)
		for(const t of c.diagnostics)for(const q of t.requests){
			const missing=v.systems[t.id].sides.filter(i=>!v.sides[i].options.some(opt=>opt.voices.length===1&&opt.ticks===q.ticks))
			assert.deepEqual(missing,[q.index])
		}
		assert(c.witnesses.length)
		if(c.uniform){
			const {ticks,order,previous,priorWitnesses}=c.uniform
			assert(!c.pending.length&&previous.length&&priorWitnesses.length)
			assert.equal(order.length,c.ids.length)
			assert(order.every(([a],j)=>!j||order[j-1][1]===a))
			assert.deepEqual(order.map(t=>t.join()).sort(),c.ids.map(i=>v.systems[i].bars.join()).sort())
			const domains=c.ids.flatMap(i=>v.systems[i].sides.map(j=>new Set(o.sides[j].readings
				.filter(t=>t.events?.length===v.sides[j].events.length&&t.events.length)
				.map(t=>v.sides[j].options[t.option].ticks))))
			assert.deepEqual([...domains[0]].filter(t=>domains.every(d=>d.has(t))),[ticks])
			assert(c.readings.every(t=>t.result.witnesses[0].ticks===ticks))
			for(const prior of previous){
				const old=prior.result.witnesses[0]
				const current=c.readings.find(t=>t.id===prior.id)
				assert.equal(current.source,'uniform')
				assert(current.assumptions.includes('constant-meter'))
				assert.notEqual(old.ticks,ticks)
				const changed=[]
				for(const part of old.parts){
					const next=current.result.witnesses[0].parts.find(p=>p.index===part.index).readings[0]
					for(const e of part.readings[0].events){
						const q=next.events.find(t=>t.id===e.id)
						if(q?.ticks!==e.ticks)changed.push({staff:part.staff,ref:e.ref,from:e.ticks,to:q?.ticks})
					}
				}
				uniformTrials.push({page,bars:prior.result.bars,ticks,previous:old.ticks,changed})
			}
		}
		const groups=new Map(),eventIds=new Map()
		for(const {id,result,source,review,control,flagProof,assumptions} of c.readings){
			const checks=compare(d,trace,gt,m,v,o,{chords:true,revision:review?.event})
			const original=view?.duplicates.length?compare(d,trace,raw,m,v,o,{chords:true,revision:review?.event}):checks
			let rawMatch=true
			const keys=[]
			if(source==='flag'){
				const t=m.vars[review.event.id]
				const levels=trace.flagLinks.filter(([stem])=>stem===flagProof.stem)
				assert.equal(t.ref,flagProof.stem)
				assert.equal(levels.length,1)
				assert.equal(levels[0][2],t.choices[review.event.pick].flag)
				assert(gt.byId.get(new Map(trace.heads).get(flagProof.head)).out.includes(levels[0][1]))
				assert.equal(review.event.ticks,control.review.event.ticks)
				assert.equal(review.event.onset,control.review.event.onset)
				assert(!checks[review.index].matches.some(q=>q.option===control.review.option))
			}
			const w=result.witnesses[0]
			let events=0
			for(const part of w.parts){
				const r=part.readings[0],match=checks[part.index].matches.find(t=>t.option===r.option)
				assert(match,page+' '+id+' '+part.index)
				if(!original[part.index].matches.some(q=>q.option===r.option)){
					rawMatch=false
					const differences=match.ids.flat().filter(ref=>duration(raw,ref,data.unit)!==duration(gt,ref,data.unit))
					assert(differences.length&&differences.every(ref=>view.duplicates.some(q=>q.owners.includes(ref))))
					discrepancies.push({page,id,side:part.index,durations:differences.map(ref=>({
						ref,raw:String(duration(raw,ref,data.unit)),distinct:String(duration(gt,ref,data.unit))
					}))})
				}
				const side=v.sides[part.index],option=side.options[r.option]
				if(source==='tracks'){
					assert(assumptions.includes('one-level-per-observed-beam'))
					for(const [j,id] of side.ids.entries()){
						const t=m.vars[id],q=t.choices[option.picks[j]]
						if(t.kind==='beam'){
							assert.equal(q.take,1)
							assert(q.omitStem==null&&!q.acrossPaper)
						}
						if(t.kind!=='stem')continue
						assert(!q.unlinked&&q.flagRun==null&&q.detachedRun==null)
						const beams=d.relations.beams.filter(b=>b.stems.includes(t.ref))
						assert.equal(q.count,beams.length)
						for(const b of beams)assert(side.ids.some(i=>m.vars[i].kind==='beam'&&m.vars[i].ref===b.id))
					}
				}
				for(const event of side.events){
					if(r.events.some(e=>e.id===event))continue
					const t=m.vars[event],q=t.choices[option.picks[side.ids.indexOf(event)]]
					assert.equal(q.reading,'unassigned')
					assert.equal(q.ticks,'0')
					if(q.header){
						assert.equal(source,'header')
						continue
					}
					assert(q.interstaff&&assumptions.includes('isolated-interstaff-loops-optional'))
					assert(d.relations.signals.some(sig=>sig.source==='pen-row-fork'&&sig.proof.kind==='loop'&&sig.stems.includes(t.ref)))
				}
				assert.equal(match.ids.length,r.events.length)
				let time=0n
				for(const [j,e] of r.events.entries()){
					const ids=match.ids[j]
					assert.equal(BigInt(e.onset),time)
					for(const ref of ids)assert.equal(duration(gt,ref,data.unit),BigInt(e.ticks))
					time+=BigInt(e.ticks)
					const key=ids.slice().sort().join()
					if(groups.has(key))assert.equal(groups.get(key),e.id)
					if(eventIds.has(e.id))assert.equal(eventIds.get(e.id),key)
					groups.set(key,e.id)
					eventIds.set(e.id,key)
					keys.push(page+'/'+key)
					seen.add(page+'/'+key)
					events++
				}
				assert.equal(String(time),w.ticks)
			}
			appearances+=events
			if(rawMatch)for(const key of keys)rawSeen.add(key)
			reports.push({page,id,source,bars:result.bars,parts:w.parts.length,events,...(compareInk?{rawMatch}:{})})
		}
		for(const w of c.witnesses){
			const times=new Map(w.proof.time.map(([i,t])=>[i,BigInt(t)])),scale=BigInt(w.proof.scale)
			const picks=new Map(),events=new Map(w.events.map(e=>[e.id,e]))
			assert.equal(events.size,groups.size)
			for(const [a,b] of chain.links)assert(times.get(a)<times.get(b))
			for(const [j,id] of chain.ids.entries()){
				const t=w.intervals[j],s=v.systems[id],[a,b]=t.bars
				assert.deepEqual(t.bars,s.bars)
				assert.equal(times.get(b)-times.get(a),scale*BigInt(t.ticks))
				for(const [l,i] of s.sides.entries()){
					const side=v.sides[i],opt=side.options[t.options[l]]
					assert.equal(opt.ticks,t.ticks)
					for(const [n,x] of side.ids.entries()){
						if(picks.has(x))assert.equal(picks.get(x),opt.picks[n])
						picks.set(x,opt.picks[n])
					}
					const reading=c.readings.find(q=>q.id===id)
					if(!reading)continue
					const r=reading.result.witnesses[0].parts[l].readings[0]
					assert.equal(t.options[l],r.option)
					for(const e of r.events){
						const actual=events.get(e.id)
						assert.equal(actual.pick,picks.get(e.id))
						assert.equal(BigInt(actual.absolute),times.get(a)+scale*BigInt(e.onset))
					}
				}
			}
		}
	}
}
const result={pages:pages.length,intervals:reports.length,pending,unsynchronized,appearances,distinct:seen.size,reports}
if(uniformTrials.length)result.uniformTrials=uniformTrials
if(compareInk){
	result.raw={intervals:reports.filter(t=>t.rawMatch).length,distinct:rawSeen.size,discrepancies}
	result.duplicates=duplicates
}
console.log(JSON.stringify(result))
fs.writeFileSync(out+(compareInk?'ink-comparison.json':'audit.json'),JSON.stringify(result))
