'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {duration}=require('./score-duration-reference')
const stage='pen-row-contact',root='data/int-results/',dir=root+'score-'+stage+'/'
const read=k=>JSON.parse(fs.readFileSync(dir+k+'.json'))
const scoped=process.argv.includes('--separated'),prefix=scoped?'separated':'system-bars'
const {reports}=read(prefix+'-local-audit')
const {tupleReferences}=read(prefix+'-tuple-reference')
const stats={pages:0,shared:0,fragments:0,confirmed:0,tuples:0,withThree:0,threeHeads:0,recovered:0,marks:0,digits:0,linked:0,local:0,localLinked:0,checked:0,exclusive:0,excluded:0}
const outcomes=[],misses={}
assert.equal(pages.length,15)
for(const page of pages){
	stats.pages++
	const review=read(page+'.review'),trial=scoped&&review.separated
	const m=read(page+'.fill'),model=trial?trial.model:read(page+'.systemBars').model,result=trial?trial.triplets:review.triplets
	assert(result.conditional&&!result.reconstructed)
	assert.equal(BigInt(result.unit),3n*BigInt(m.unit))
	const trace={},gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {width}=decodeGray('data/muscima-pp/images/'+page+'.png')
	evalPage(page,root+'integral-'+stage,trace,{useInkPaths:true})
	const stems=new Map(trace.stems),heads=new Map(trace.heads)
	const tuples=gt.nodes.filter(t=>t.cls==='tuple')
	const withThree=tuples.filter(t=>t.out.some(j=>gt.byId.get(j).cls==='numeral3'))
	const threeHeads=withThree.filter(t=>t.in.length===3&&t.in.every(j=>gt.byId.get(j).cls.startsWith('notehead')))
	stats.tuples+=tuples.length
	stats.withThree+=withThree.length
	stats.threeHeads+=threeHeads.length
	let graph
	function readGraph(){
		return graph??=JSON.parse(fs.readFileSync(root+'integral-'+stage+'/'+page+'.json')).relations
	}
	const matches=result.marks.map(t=>{
		stats.marks++
		const digits=gt.nodes.filter(n=>n.cls==='numeral3'&&maskAt(n,t.pixel%width,Math.floor(t.pixel/width)))
		if(digits.length)stats.digits++
		const groups=gt.nodes.filter(n=>n.cls==='tuple'&&digits.some(d=>n.out.includes(d.id)))
		const hits=groups.filter(n=>n.in.length===3&&new Set(t.stems.map(i=>stems.get(i))).size===3&&
			n.in.every(id=>t.stems.some(i=>gt.byId.get(id).out.includes(stems.get(i)))))
		if(hits.length===1)stats.linked++
		return hits.length===1?hits[0]:null
	})
	for(const [i,t] of result.marks.entries())if(t.arms){
		stats.shared++
		const group=matches[i]
		assert(group,'Unconfirmed shared row proposal')
		const digit=group.out.map(j=>gt.byId.get(j)).find(n=>n.cls==='numeral3'&&
			t.arms.every(k=>maskAt(n,k%width,Math.floor(k/width))))
		assert(digit,'Arms belong to different signs')
		const staffLine=gt.nodes.some(n=>n.cls==='staffLine'&&t.ports.every(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
		assert(staffLine,'Unconfirmed through path')
	}
	for(const f of result.fragments){
		stats.fragments++
		assert.equal(f.origin,null)
		const group=matches[f.mark]
		if(!group)continue
		const ids=f.triplet.sequence.map(e=>heads.get(m.vars[e.id].heads[0]))
		const expected=group.in.slice().sort((i,j)=>gt.byId.get(i).left-gt.byId.get(j).left)
		if(ids.join()!==expected.join())continue
		const beams=new Map(trace.beams).get(result.marks[f.mark].beam)
		let valid=beams?.length===1&&ids.every(id=>gt.byId.get(id).out.includes(beams[0]))
		for(const [timeline,factor] of [[f.ordinary,3n],[f.triplet,2n]]){
			let time=0n
			for(const [j,e] of timeline.sequence.entries()){
				const n=gt.byId.get(ids[j])
				if(!n.out.includes(stems.get(m.vars[e.id].ref)))valid=false
				if(BigInt(e.onset)!==time||BigInt(e.ticks)!==duration(gt,n.id,m.unit)*factor)valid=false
				time+=BigInt(e.ticks)
			}
			assert.equal(time,BigInt(timeline.ticks))
		}
		if(valid)stats.confirmed++
		else console.log('unconfirmed timing',page,group.id)
	}
	stats.recovered+=threeHeads.filter(n=>matches.includes(n)).length
	for(const n of threeHeads.filter(q=>!matches.includes(q))){
		const owners=n.in.map(id=>trace.stems.filter(([,g])=>gt.byId.get(id).out.includes(g)).map(([i])=>i))
		const common=gt.byId.get(n.in[0]).out.filter(i=>gt.byId.get(i).cls==='beam'&&n.in.every(j=>gt.byId.get(j).out.includes(i)))
		const reason=owners.some(a=>!a.length)?'missingStem':!common.length?'noCommonReferenceBeam':
			!trace.beams.some(([,ids])=>ids.some(i=>common.includes(i)))?'missingBeam':
			!readGraph().beams.some(b=>b.stems.length===3&&owners.every(a=>a.some(i=>b.stems.includes(i))))?'membership':'markOrPlacement'
		misses[reason]=(misses[reason]||0)+1
	}
	for(const side of result.sides){
		const s=model.sides[side.index]
		const i=reports.findIndex(t=>t.page===page&&t.staff===s.staff&&t.bars.join()===s.bars.join())
		assert(i>=0)
		const refs=tupleReferences.filter(q=>q.side===i)
		const valid=[]
		for(const id of new Set(side.readings.flatMap(t=>t.variants.flatMap(q=>q.marks)))){
			stats.local++
			if(matches[id])stats.localLinked++
		}
		assert.deepEqual(side.readings.map(q=>q.option),s.readings.map(q=>q.option))
		for(const {option,variants} of side.readings){
			const events=s.readings[option].events
			assert.deepEqual(variants[0].marks,[])
			assert.equal(BigInt(variants[0].ticks),3n*BigInt(s.options[option].ticks))
			for(const v of variants){
				stats.checked++
				const groups=v.marks.map(j=>matches[j])
				assert.deepEqual(v.sequence.map(e=>e.id),events.map(e=>e.id))
				let end=0n
				for(const e of v.sequence){
					const event=events.find(t=>t.id===e.id)
					const scaled=v.marks.some(id=>result.marks[id].stems.includes(m.vars[e.id].ref)&&m.vars[e.id].kind==='stem')
					assert.equal(BigInt(e.ticks),BigInt(event.ticks)*(scaled?2n:3n))
					assert.equal(BigInt(e.onset),end)
					end+=BigInt(e.ticks)
				}
				assert.equal(BigInt(v.ticks),end)
				if(!groups.length||groups.includes(null)||!refs.some(q=>q.option===option&&q.tuples.length===groups.length&&
					q.tuples.every(t=>groups.some(g=>g.id===t.id))))continue
				for(const e of v.sequence){
					const t=m.vars[e.id]
					assert.equal(t.kind,'stem')
					for(const h of t.heads){
						const n=gt.byId.get(heads.get(h))
						assert(n.out.includes(stems.get(t.ref)))
						const triplet=groups.some(q=>q.in.includes(n.id))
						assert.equal(BigInt(e.ticks),duration(gt,n.id,m.unit)*(triplet?2n:3n))
					}
				}
				valid.push({option,marks:v.marks,ticks:v.ticks})
			}
		}
		outcomes.push({page,staff:s.staff,bars:s.bars,refs:refs.length,valid})
	}
	for(const component of result.components){
		const lists=component.indices.map(i=>result.sides.find(t=>t.index===i).readings.flatMap(t=>t.variants.map((q,j)=>[t.option,j])))
		let all=[[]]
		for(const list of lists)all=all.flatMap(a=>list.map(b=>[...a,b]))
		const accepted=all.filter(a=>{
			const pixels=a.flatMap(([option,j],i)=>result.sides.find(t=>t.index===component.indices[i]).readings[option].variants[j].marks.map(k=>result.marks[k].pixel))
			return new Set(pixels).size===pixels.length
		})
		assert.deepEqual(component.choices,accepted)
		stats.exclusive+=accepted.length
		stats.excluded+=all.length-accepted.length
	}
}
assert.equal(stats.confirmed,stats.fragments,'Unverified timing fragment')
const affected=new Set(tupleReferences.map(q=>q.side))
const retained=outcomes.filter(t=>t.valid.length).length
stats.affected=affected.size
stats.timed=retained
if(!scoped)assert.equal(retained,affected.size,'A nominal match with a tuplet lacks a supported timing')
console.log(JSON.stringify({stats,misses,outcomes}))
