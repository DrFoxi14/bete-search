'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const root='data/int-results/',dir=root+'integral-pen-port-path',out=root+'score-pen-port-path/'
const reports=[]
const {duration}=require('./score-duration-reference')
let strict=0,grouped=0
assert.equal(pages.length,15)
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(root+'score-pen-quarter-fork/'+page+'.'+k+'.json'))
	const d=JSON.parse(fs.readFileSync(dir+'/'+page+'.json')),trace={}
	evalPage(page,dir,trace,{useInkPaths:true})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const args=[d,trace,gt,read('fill'),read('voices'),read('ordered')]
	const checks=compare(...args),chords=compare(...args,{chords:true})
	for(const old of read('sequence-check').checks){
		const now=checks[old.side]
		for(const match of old.matches)assert(now.matches.some(t=>t.option===match.option&&t.ids.join()===match.ids.join()))
		for(const match of now.matches)assert(chords[old.side].matches.some(t=>t.option===match.option&&t.ids.flat().join()===match.ids.join()))
		if(now.matches.length)strict++
		if(chords[old.side].matches.length)grouped++
	}
	const data=JSON.parse(fs.readFileSync(out+page+'.json'))
	assert(data.conditional&&!data.reconstructed)
	assert.equal(data.trials.length,read('joint').results.reduce((n,t)=>n+t.review.length,0))
	for(const {review,result,unit} of data.trials){
		assert(result.witnesses.length)
		const revised=compare(...args,{chords:true,revision:review.event})
		for(const w of result.witnesses){
			const parts=w.parts.map(p=>{
				const matches=p.readings.map(q=>revised[p.index].matches.find(t=>t.option===q.option))
				for(const [i,q] of p.readings.entries()){
					let time=0n
					for(const [j,e] of q.events.entries()){
						if(matches[i])for(const id of matches[i].ids[j])assert.equal(BigInt(e.ticks),duration(gt,id,unit))
						assert.equal(BigInt(e.onset),time)
						time+=BigInt(e.ticks)
						if(e.revise)assert.equal(e.id,review.event.id)
					}
					assert.equal(String(time),w.ticks)
					if(matches[i])assert.equal(q.events.length,matches[i].ids.length)
				}
				return {staff:p.staff,options:matches.length,matched:matches.filter(Boolean).length,ids:matches.map(t=>t?.ids)}
			})
			reports.push({page,bars:result.bars,unique:result.unique,parts,verified:result.unique&&parts.every(p=>p.matched===1)})
		}
	}
}
console.log({strict,grouped},JSON.stringify(reports))
fs.writeFileSync(out+'audit.json',JSON.stringify({strict,grouped,reports}))
