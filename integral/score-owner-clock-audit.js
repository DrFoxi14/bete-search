'use strict'
const assert=require('node:assert/strict')
const {maskAt}=require('../tools/muscima/mung')
// Verify each word directly on two clocks. Active beam endpoints in
// different exclusive voices are incompatible even across shared events.
function verify(m,g,record,proof){
	const q=g.solutions[record.index],selected=new Map(g.incidence.ids.map((i,k)=>[i,g.incidence.picks[q.choice][k]]))
	const rows=m.rows.filter(r=>r.kind==='incidence'&&selected.has(r.terms[0].id))
	const owners=new Map()
	let edits=0
	assert.equal(record.options.length,g.lines.length)
	for(const [i,words] of record.options.entries()){
		assert(words.length&&new Set(words).size===words.length)
		const events=g.lines[i].readings[q.picks[i]].events
		const times=events.map(e=>{
			const v=m.vars[e.id],value=BigInt(e.ticks)
			if(!proof||v.kind!=='stem'||v.ref!==proof.stem)return value
			assert.equal(value%2n,0n)
			edits++
			return value/2n
		})
		for(const word of words){
			assert.equal(word.length,events.length)
			const time=[0n,0n],exclusive=new Map()
			for(const [j,e] of events.entries()){
				const lanes={s:[0,1],0:[0],1:[1]}[word[j]]
				const earliest=time[0]<time[1]?time[0]:time[1]
				for(const lane of lanes){
					assert.equal(time[lane],earliest)
					time[lane]+=times[j]
				}
				for(const row of rows.filter(r=>r.terms[0].id===e.id))for(const t of row.terms.slice(1)){
					if(!BigInt(t.values[selected.get(t.id)]))continue
					if(owners.has(t.id))assert.equal(owners.get(t.id),i)
					owners.set(t.id,i)
					if(lanes.length===2)continue
					if(exclusive.has(t.id))assert.equal(exclusive.get(t.id),word[j])
					exclusive.set(t.id,word[j])
				}
			}
			assert.deepEqual(time,[BigInt(record.ticks),BigInt(record.ticks)])
		}
	}
	assert.equal(edits,proof?1:0)
}
function inspectClocks(m,g,clock,good,trace,gt){
	for(const v of clock.baseline)verify(m,g,v,null)
	const conflicts=[]
	for(const {proof,variants} of clock.revisions){
		const stem=gt.byId.get(new Map(trace.stems).get(proof.stem))
		const ids=new Map(trace.beams).get(proof.extra)
		assert.equal(ids.length,1)
		const beam=gt.byId.get(ids[0])
		let shared=0
		for(let y=stem.top;y<stem.top+stem.h;y++)for(let x=stem.left;x<stem.left+stem.w;x++)
			if(maskAt(stem,x,y)&&maskAt(beam,x,y))shared++
		const supported=[]
		for(const v of variants){
			verify(m,g,v,proof)
			assert(!clock.baseline.some(t=>t.index===v.index&&t.ticks===v.ticks))
			if(good.includes(g.solutions[v.index]))supported.push(v)
		}
		conflicts.push({stem:stem.id,beam:beam.id,shared,referenceLink:stem.in.some(i=>gt.byId.get(i).out.includes(beam.id)),variants:variants.length,supported})
	}
	return conflicts
}
module.exports={inspectClocks}
