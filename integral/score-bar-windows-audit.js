'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {resolve}=require('./score-system')
const {project}=require('./score-writing-profile')
const {analyze}=require('./score-bar-windows')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const inventory=read('duration-inventory').records
const stats={},exposed=new Set(),recovered=new Set(),checks=new Set(),incidents=new Set()
function count(k,n=1){stats[k]=(stats[k]||0)+n}
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {input}=project(read('integral-island-signs/'+page),im)
	const model=resolve(input,true,true)
	const {barWindows:report}=read('score-pen-row-contact/'+page+'.review')
	const {variables,...saved}=report
	assert.deepEqual(JSON.parse(JSON.stringify(analyze(input.relations,model))),saved)
	assert(report.conditional&&!report.reconstructed)
	assert.equal(variables.length,model.vars.length)
	count('pages')
	const items=inventory.filter(t=>t.page===page)
	function verify(choices,bars,targets){
		const picks=new Map(choices.map(t=>[t.id,t.pick]))
		for(const t of choices){
			const v=model.vars[t.id]
			assert(t.choices.includes(t.pick)&&t.choices.every(k=>v.retained.includes(k)))
		}
		for(const row of model.rows.filter(t=>t.kind==='incidence'&&t.terms.some(a=>picks.has(a.id))))
			assert.equal(row.terms.reduce((s,t)=>s+t.values[picks.get(t.id)],0n),row.target)
		for(const [i,b] of bars.entries()){
			const ticks=b.events.reduce((s,id)=>s+model.vars[id].choices[picks.get(id)].ticks,0n)
			assert.equal(String(ticks),targets[i])
		}
	}
	for(const {intervals,windows,conflicts,requests,staff} of report.tracks){
		for(const b of intervals)count(b.totals.length?'intervals':'blocked')
		count('windows',windows.length)
		count('distinctRequests',new Set(requests.map(t=>t.index)).size)
		count('conflicts',conflicts.length)
		for(const w of windows){
			const bars=intervals.slice(w.start,w.end+1)
			for(const a of w.alternatives)verify(a.choices,bars,bars.map(()=>a.ticks))
			for(const id of bars.flatMap(t=>t.events)){
				const v=model.vars[id]
				if(v.kind!=='stem')continue
				const allowed=new Set(w.alternatives.flatMap(a=>a.choices.find(t=>t.id===id).choices))
				for(const t of items.filter(t=>t.status==='ambiguous'&&v.heads.includes(t.id))){
					const values=new Set([...allowed].map(k=>model.vars[id].choices[k].ticks))
					if(![...values].some(x=>x*BigInt(t.unit)===BigInt(t.expected)*model.unit)){
						exposed.add(page+'/'+t.id)
						count('excludedByWindow')
					}
				}
			}
		}
		for(const q of requests){
			count(q.reason)
			if(q.open)count('openRequests')
			if(!intervals[q.index].events.length)count('emptyRequests')
			const bars=intervals.slice(q.start,q.end+1)
			if(bars.length>3)count('extended')
			for(const a of q.alternatives){
				verify(a.choices,bars,bars.map((_,j)=>q.start+j===q.index?a.actual:a.target))
				assert.notEqual(a.delta,'0')
				assert.equal(BigInt(a.actual)+BigInt(a.delta),BigInt(a.target))
			}
			for(const t of q.inspect.ink){
				assert(input.relations.unexplained.some(u=>u.kind===t.kind&&u.id===t.id&&u.measures.some(m=>m.staff===staff&&m.bars.join()===q.inspect.bars.join())))
				incidents.add(page+'/'+t.kind+'/'+t.id)
			}
			for(const t of q.inspect.checks){
				const v=model.vars[t.id]
				assert.equal(BigInt(t.required)-v.choices[t.pick].ticks,BigInt(q.alternatives[t.alternative].delta))
				if(v.kind!=='stem')continue
				for(const item of items.filter(n=>n.status==='absent'&&v.heads.includes(n.id))){
					const key=page+'/'+item.id
					checks.add(key)
					if(BigInt(t.required)*BigInt(item.unit)===BigInt(item.expected)*model.unit)recovered.add(key)
				}
			}
		}
	}
}
console.log(stats,{distinctInk:incidents.size,atRisk:exposed.size,absentChecked:checks.size,expectedInRequests:recovered.size})
