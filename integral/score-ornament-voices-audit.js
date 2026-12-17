'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {blocksFor}=require('./score-voice-forks')
const root='data/int-results/',stage='pen-row-contact',dir=root+'score-'+stage+'/'
const stats={pages:0,sides:0,options:0,schedules:0,requiredSmall:0,requiredOther:0}
const read=k=>JSON.parse(fs.readFileSync(dir+k+'.json'))
// Independent exhaustive enumeration. Test clocks only after assigning
// the whole word, without using the solver's chronological pruning.
function enumerate(events,eligible,blocks,m){
	const words=[],word=[]
	function test(){
		const time=[0n,0n],owners=new Map()
		let previous=0n,first=true
		for(const [i,lane] of word.entries()){
			if(lane==='o'){
				if(![0,1].some(v=>{
					const j=word.indexOf(v,i+1)
					return j>=0&&m.vars[events[j].id].kind==='stem'
				}))return
				if(blocks.indexOf(blocks[i])!==blocks.lastIndexOf(blocks[i]))return
				continue
			}
			if(first&&lane===1||time[lane]<previous)return
			first=false
			previous=time[lane]
			time[lane]+=BigInt(events[i].ticks)
			if(owners.has(blocks[i])&&owners.get(blocks[i])!==lane)return
			owners.set(blocks[i],lane)
		}
		if(time[0]&&time[0]===time[1])words.push(word.join('')+'/'+time[0])
	}
	function walk(i){
		if(i===events.length)return test()
		for(const v of eligible.includes(events[i].id)?[0,1,'o']:[0,1]){
			word.push(v)
			walk(i+1)
			word.pop()
		}
	}
	walk(0)
	return words.sort()
}
for(const page of pages){
	stats.pages++
	const m=read(page+'.fill'),model=read(page+'.systemBars').model,result=read(page+'.review').ornamentVoices
	assert(result.conditional&&!result.reconstructed)
	const rows=m.rows.filter(t=>t.kind==='incidence')
	for(const q of result.sides){
		stats.sides++
		const s=model.sides[q.index]
		assert.deepEqual(q.readings.map(t=>t.option),s.readings.map(t=>t.option))
		const all=[]
		for(const t of q.readings){
			stats.options++
			const events=s.readings[t.option].events
			const blocks=blocksFor(s,s.options[t.option],rows)
			const expected=enumerate(events,t.eligible,blocks,m)
			assert.deepEqual(t.variants.map(a=>a.lanes+'/'+a.ticks).sort(),expected)
			for(const a of t.variants){
				stats.schedules++
				all.push(a)
				for(const [k,e] of events.entries()){
					const anchor=a.anchors.find(z=>z.id===e.id)
					assert.equal(!!anchor,a.lanes[k]==='o')
					if(!anchor)continue
					assert.equal(anchor.performed,null)
					assert.equal(anchor.nominal,e.ticks)
					const choices=[0,1].flatMap(voice=>{
						const j=a.lanes.indexOf(String(voice),k+1)
						return j>=0&&m.vars[events[j].id].kind==='stem'?[{voice,anchor:events[j].id}]:[]
					})
					assert.deepEqual(anchor.choices,choices)
				}
			}
		}
		assert.deepEqual(q.required,s.events.filter(id=>all.length&&all.every(a=>a.anchors.some(z=>z.id===id))))
		if(!q.required.length)continue
		const trace={},e=evalPage(page,root+'integral-'+stage,trace,{useInkPaths:true})
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const head=id=>gt.byId.get(new Map(trace.heads).get(m.vars[id].heads?.[0]))
		const staff=e.clefTruth.find(a=>a.strict&&a.staff===s.staff)?.gt
		for(const id of q.required){
			if(head(id)?.cls==='noteheadFullSmall')stats.requiredSmall++
			else stats.requiredOther++
		}
		const witnesses=[]
		for(const t of q.readings)for(const a of t.variants){
			if(!s.readings[t.option].events.every(z=>{
				const n=head(z.id),v=m.vars[z.id],pick=v.choices[z.pick]
				if(!n||v.heads.length!==1||!n.out.includes(staff)||!n.out.includes(new Map(trace.stems).get(v.ref)))return false
				const marks=n.out.map(i=>gt.byId.get(i).cls)
				if(marks.filter(k=>k==='beam').length!==pick.count||marks.filter(k=>k.startsWith('flag')).length!==pick.flag||
					marks.filter(k=>k==='augmentationDot').length!==pick.d||pick.hollow!==(n.cls==='noteheadHalf'))return false
				if(String(duration(gt,n.id,m.unit))!==z.ticks)return false
				const anchor=a.anchors.find(b=>b.id===z.id)
				return n.cls==='noteheadFullSmall'?anchor?.choices.some(c=>head(c.anchor)?.out.includes(n.id)):!anchor
			}))continue
			witnesses.push([t.option,a.lanes])
		}
		console.log(page,q.staff,q.bars,q.required,q.totals,witnesses)
	}
}
assert.equal(stats.pages,15)
console.log(stats)
