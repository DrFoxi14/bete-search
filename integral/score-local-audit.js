'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const extended=process.argv.includes('--system-bars')
const branch=process.argv.includes('--flag-trial')
if(branch&&!extended)throw Error('Flag trial requires extended bars')
const separated=process.argv.includes('--separated')
if(separated&&(!extended||branch))throw Error('Separated branch requires system bars alone')
const aliasCheck=process.argv.includes('--reference-aliases'),duplicates=[]
const prefix=(aliasCheck?'aliases-':'')+(separated?'separated-':branch?'flag-trial-':extended?'system-bars-':'')
const {project}=require('./score-system-bars')
const {source,dir}=require('./score-source')
const {compare}=require('./score-sequence-reference')
const {duration}=require('./score-duration-reference')
const {local}=require('./score-local')
const counts={bounds:0,blocked:0,ordered:0,events:0,groups:0,conflicts:0,requests:0}
const tupleReferences=[]
const reports=[],results={},trials=[],rejected=[],referenceGroups=[]
assert.equal(pages.length,15)
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(dir+page+'.'+k+'.json'))
	const alt=extended&&read('systemBars')
	const trial=separated?read('review').separated:branch&&alt.flagTrial
	const m=read('fill'),v=trial?trial.model:extended?alt.model:read('local'),data=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const r=extended?project(data.relations,alt.links):data.relations,trace={}
	const computed=local(r,m)
	if(extended)computed.assumptions.push('continuous-carriers-extend-boundaries')
	assert.deepEqual(computed,extended?alt.model:v)
	if(separated)assert.deepEqual(trial,require('./score-separated').separated(data,m,alt,read('review').triplets.marks))
	if(branch){
		assert.deepEqual(require('./score-flag-trial').flagTrial(r,m),alt.flagTrial)
		if(trial){
			assert(trial.conditional&&!trial.reconstructed&&v.conditional&&!v.reconstructed)
			for(const a of trial.assumptions){
				assert(m.open.some(t=>t.reason==='note-or-flag'&&t.ref===a.alternative.ref))
				const id=m.vars.findIndex(t=>t.kind==='stem'&&t.ref===a.owner)
				assert(id>=0)
				for(const s of v.sides.filter(s=>s.events.includes(id)))for(const o of s.readings){
					const pick=o.events.find(e=>e.id===id).pick
					assert.equal(m.vars[id].choices[pick].flag,a.flags)
				}
			}
		}
	}
	const bounds=r.staves.reduce((n,t)=>n+Math.max(0,r.barlines.filter(b=>b.staves.includes(t.id)).length-1),0)
	assert.equal(v.sides.length+v.blocked.length,bounds)
	counts.bounds+=bounds
	counts.blocked+=v.blocked.length
	counts.ordered+=v.sides.length
	counts.groups+=v.uniform.length
	counts.conflicts+=v.uniform.filter(t=>!t.ticks.length).length
	counts.requests+=v.uniform.flatMap(t=>t.requests).length
	const evaluation=evalPage(page,source,trace,{useInkPaths:true})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	let inspect
	const check=compare({...data,relations:r},trace,gt,m,v,v,{chords:true,inspect:q=>{inspect=q}})
	const U=n=>(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
	const raw=gt.nodes.filter(n=>n.cls==='measureSeparator')
	const alias=aliasCheck&&require('./score-separator-aliases').aliases(raw,gt.byId)
	if(alias&&alias.duplicates.length)duplicates.push({page,groups:alias.duplicates})
	const separators=alias?alias.unique:raw
	const marks=gt.nodes.filter(n=>/^(notehead|rest)/.test(n.cls))
	function boundaries(s,q){
		if(!evaluation.clefTruth.some(t=>t.staff===s.staff&&t.strict&&t.gt===q.staff))return false
		const all=separators.filter(n=>n.out.includes(q.staff)).sort((a,b)=>U(a)-U(b))
		const ids=s.bars.map(id=>{
			const b=r.barlines.find(t=>t.id===id)
			const n=Math.ceil(Math.max(Math.abs(b.x2-b.x1),Math.abs(b.y2-b.y1)))
			const hits=all.filter(t=>t.out.some(j=>{
				const bar=gt.byId.get(j)
				if(!/^barline/.test(bar.cls))return false
				for(let k=0;k<=n;k++)if(maskAt(bar,Math.round(b.x1+(b.x2-b.x1)*k/n),Math.round(b.y1+(b.y2-b.y1)*k/n)))return true
				return false
			}))
			return hits.length===1?all.indexOf(hits[0]):-1
		})
		if(ids[0]<0||ids[1]!==ids[0]+1)return false
		const [lo,hi]=ids.map(i=>U(all[i]))
		const expected=marks.filter(t=>t.out.includes(q.staff)&&lo<U(t)&&U(t)<hi)
		const actual=q.ids.flat()
		return expected.length===actual.length&&expected.every(t=>actual.includes(t.id))
	}
	const referenceSides=[]
	for(const [i,s] of v.sides.entries()){
		counts.events+=s.events.length
		const matches=check[i].matches.filter(q=>boundaries(s,q)&&q.ids.every((group,k)=>group.every(id=>
			String(duration(gt,id,m.unit))===s.readings[q.option].events[k].ticks)))
		// Nominal duration() ignores tuplets. Keep annotation evidence
		// out of the solver and account for these matches separately.
		for(const q of matches){
			const ids=new Set(q.ids.flat())
			const tuples=gt.nodes.filter(n=>n.cls==='tuple'&&
				(n.in.some(id=>ids.has(id))||[...ids].some(id=>gt.byId.get(id).out.includes(n.id))))
			if(tuples.length)tupleReferences.push({side:reports.length,option:q.option,
				tuples:tuples.map(n=>({id:n.id,members:n.in,marks:n.out.map(i=>gt.byId.get(i).cls)}))})
		}
		const totals=[...new Set(matches.map(q=>{
			const sum=q.ids.reduce((value,group)=>value+BigInt(duration(gt,group[0],m.unit)),0n)
			assert.equal(String(sum),s.options[q.option].ticks)
			return String(sum)
		}))]
		referenceSides.push({staff:s.staff,totals})
		const parallel=v.parallel.find(t=>t.ids.includes(i)),uniform=v.uniform.find(t=>t.ids.includes(i))
		const separate=!s.shared
		const report={page,staff:s.staff,bars:s.bars,separate,events:s.events.length}
		for(const [key,times] of [['local',null],['parallel',parallel.ticks],['uniform',uniform.ticks]]){
			const options=s.readings.filter(t=>!times||times.includes(s.options[t.option].ticks))
			const signatures=new Set(options.map(t=>JSON.stringify(t.events.map(e=>e.pick))))
			const hit=matches.some(q=>options.some(t=>t.option===q.option))
			report[key]={readings:signatures.size,hit}
			for(const group of separate?['all','single']:['all']){
				const z=results[group+'-'+key]??={checked:0,available:0,unique:0,uniqueCorrect:0,uniqueEvents:0}
				z.checked++
				if(hit)z.available++
				if(signatures.size===1){
					z.unique++
					if(hit){
						z.uniqueCorrect++
						z.uniqueEvents+=s.events.length
					}
				}
			}
		}
		for(const trial of v.polyphony.trials.filter(t=>t.id===i)){
			const compatible=[]
			for(const w of trial.witnesses){
				const ids=w.voices.flat().map(e=>e.id)
				assert.deepEqual(ids.sort(),[...s.events].sort())
				for(const voice of w.voices){
					let end=0n
					for(const e of voice){
						assert.equal(e.onset,String(end))
						assert.equal(e.pick,s.options[w.option].picks[s.ids.indexOf(e.id)])
						end+=BigInt(e.ticks)
					}
					assert.equal(String(end),trial.target)
				}
				if(matches.some(q=>q.option===w.option))compatible.push(w.option)
			}
			trials.push({page,staff:s.staff,bars:s.bars,target:trial.target,compatible})
		}
		if(report.local.readings===1&&!report.local.hit){
			const staff=evaluation.clefTruth.find(t=>t.staff===s.staff&&t.strict)?.gt
			const [lo,hi]=s.bars.map(id=>r.barlines.find(t=>t.id===id).U)
			const expected=staff===undefined?[]:marks.filter(n=>n.out.includes(staff)&&lo<U(n)&&U(n)<hi)
			const events=s.readings[0].events
			const groups=events.map(inspect.groupFor),actual=groups.flat().filter(Boolean)
			const reasons=new Set(),mismatches=[]
			if(staff===undefined)reasons.add('staff')
			if(new Set(actual).size!==actual.length)reasons.add('duplicate')
			if(staff!==undefined&&actual.some(n=>!expected.includes(n)))reasons.add('outside')
			const missing=expected.filter(n=>!actual.includes(n)).map(n=>({id:n.id,kind:n.cls}))
			if(missing.length)reasons.add('missing')
			for(const [j,e] of events.entries()){
				const t=m.vars[e.id],q=t.choices[e.pick],group=groups[j]
				if(!inspect.fits(e)){
					const notes=group.map(n=>n&&({id:n.id,kind:n.cls,marks:n.out.map(i=>gt.byId.get(i).cls)}))
					const badBeam=t.kind==='stem'&&notes.some(n=>n&&n.marks.filter(k=>k==='beam').length!==q.count)
					reasons.add(!notes.length||notes.some(n=>!n)?'unmatched':badBeam?'beam-count':'event')
					mismatches.push({kind:t.kind,ref:t.ref,pick:q,notes})
				}
				if(j&&groups[j-1].some(n=>n&&group.some(b=>b&&U(n)>=U(b))))reasons.add('order')
			}
			for(const q of check[i].matches){
				if(!boundaries(s,q))reasons.add('boundary')
				if(q.ids.some((g,k)=>g.some(id=>String(duration(gt,id,m.unit))!==s.readings[q.option].events[k].ticks)))reasons.add('duration')
			}
			if(!reasons.size)reasons.add('unresolved-reference')
			rejected.push({page,staff:s.staff,bars:s.bars,reasons:[...reasons],missing,mismatches})
		}
		reports.push(report)
	}
	for(const {ids,ticks} of v.parallel){
		if(ids.length<2)continue
		const sides=ids.map(i=>referenceSides[i])
		const checked=sides.every(s=>s.totals.length)
		const common=checked?sides[0].totals.filter(t=>sides.every(q=>q.totals.includes(t))):null
		if(checked)assert(common.every(t=>ticks.includes(t)))
		referenceGroups.push({page,bars:v.sides[ids[0]].bars,unit:m.unit,sides,common})
	}
}
const complete=referenceGroups.filter(t=>t.common!==null)
const incompatible=complete.filter(t=>!t.common.length)
console.log({groups:referenceGroups.length,complete:complete.length,incompatible})
fs.writeFileSync(dir+prefix+'parallel-reference.json',JSON.stringify(referenceGroups))
console.log({counts,results},trials)
fs.writeFileSync(dir+prefix+'local-audit.json',JSON.stringify({counts,results,reports,trials,rejected}))

const nominalOnly={}
for(const key of ['local','parallel','uniform']){
	const affected=new Set(tupleReferences.map(q=>q.side))
	const hits=reports.filter((t,i)=>t[key].hit&&affected.has(i))
	nominalOnly[key]={withTuple:hits.length,uniqueWithTuple:hits.filter(t=>t[key].readings===1).length}
}
console.log({nominalOnly})
fs.writeFileSync(dir+prefix+'tuple-reference.json',JSON.stringify({nominalOnly,tupleReferences}))

if(aliasCheck)fs.writeFileSync(dir+prefix+'duplicates.json',JSON.stringify(duplicates))
