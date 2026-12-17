'use strict'
// Omit one term in the middle sum. Keep the original variable and all
// its beam incidences, so the control isolates duration accounting.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {resolve}=require('./score-system')
const {project}=require('./score-writing-profile')
const {inventory,requests,support}=require('./score-bar-windows')
const {sums}=require('./score-feedback')
const totals={pages:0,triples:0,terms:0,requests:0,extended:0,uniqueDelta:0,undetected:0}
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const raw=JSON.parse(fs.readFileSync('data/int-results/integral-grid-profile/'+page+'.json'))
	const {input}=project(raw,im),m=resolve(input,true,true)
	totals.pages++
	for(const {intervals} of inventory(input.relations,m)){
		for(let k=1;k+1<intervals.length;k++){
			const bars=intervals.slice(k-1,k+2),[l,b,r]=bars
			const matched=l.totals.filter(t=>r.totals.includes(t)&&b.totals.includes(t))
				.map(t=>support(m,bars,t)).filter(Boolean)
			if(!matched.length)continue
			totals.triples++
			assert.equal(requests(m,bars).length,0)
			for(const id of b.events){
				const values=new Set(matched.flatMap(solution=>solution.find(t=>t.id===id).choices)
					.map(i=>String(m.vars[id].choices[i].ticks)))
				if(values.has('0'))continue
				totals.terms++
				const events=b.events.filter(i=>i!==id),domain=sums(m,events)
				const middle={...b,events,zero:domain.has(0n),totals:[...domain.keys()].filter(t=>t>0n).map(String)}
				const altered=intervals.slice()
				altered[k]=middle
				const delta=new Set()
				let direct=false
				for(const q of requests(m,altered,k)){
					const original=intervals.slice(q.start,q.end+1)
					const witnesses=b.totals.filter(t=>original.every(x=>x.totals.includes(t)))
						.map(t=>support(m,original,t)).filter(Boolean)
					if(!witnesses.length)continue
					const differences=new Set(q.alternatives.map(t=>t.delta))
					for(const w of witnesses)for(const choice of w.find(t=>t.id===id).choices)
						assert(differences.has(String(m.vars[id].choices[choice].ticks)))
					for(const d of differences)delta.add(d)
					if(original.length===3)direct=true
				}
				if(!delta.size){totals.undetected++;continue}
				totals.requests++
				if(!direct)totals.extended++
				if(delta.size===1)totals.uniqueDelta++
			}
		}
	}
}
assert.equal(totals.terms,totals.requests+totals.undetected)
console.log(totals)
