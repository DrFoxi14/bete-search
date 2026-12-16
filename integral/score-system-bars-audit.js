'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {supported}=require('./anchor-cycle')
const {candidates}=require('./pen-bar-system')
const {source,dir}=require('./score-source')
const read=k=>JSON.parse(fs.readFileSync(dir+k+'.json'))
const pair=k=>[read(k),read('system-bars-'+k)]
const [before,after]=pair('separator-audit')
const [old,current]=pair('local-audit')
assert.equal(pages.length,15)
const stats={links:0,uncertain:0,conflicts:0,requests:0}
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {links,model,conflicts,conditional,reconstructed}=read(page+'.systemBars')
	assert(conditional&&!reconstructed&&model.conditional&&!model.reconstructed)
	assert.deepEqual(links,candidates(input,im))
	const g=input.res.graph
	for(const p of links){
		stats.links++
		if(p.uncertain.length)stats.uncertain++
		assert(p.walks.length)
		for(const path of p.walks){
			assert(supported(path.edges.map(i=>g.edges[i]),g.nodes,im))
			assert.equal(new Set(path.order).size,path.order.length)
		}
		const match=after.reports.filter(t=>t.page===page&&t.bars.includes(p.bar))
		assert.equal(match.length,1)
		assert(match[0].expected.includes(p.staff))
	}
	const local=read(page+'.local')
	assert.deepEqual(model.sides.filter(s=>local.sides.some(t=>s.staff===t.staff&&s.bars.join()===t.bars.join())).map(t=>t.events),
		local.sides.filter(t=>model.sides.some(s=>s.staff===t.staff&&s.bars.join()===t.bars.join())).map(t=>t.events))
	assert.equal(conflicts.length,model.parallel.filter(t=>!t.ticks.length).length)
	for(const {ids,bars,requests} of conflicts){
		stats.conflicts++
		for(const id of ids){
			const others=ids.filter(i=>i!==id),side=model.sides[id]
			assert.deepEqual(bars,side.bars)
			const common=others.map(i=>model.sides[i].options.map(t=>t.ticks)).reduce((a,b)=>a.filter(k=>b.includes(k)))
			const selected=requests.filter(t=>t.id===id)
			assert.deepEqual(new Set(selected.map(t=>t.target)),new Set(common))
			for(const t of selected){
				stats.requests++
				assert.equal(t.staff,side.staff)
				assert.deepEqual(t.witnesses.map(w=>w.side),others)
				for(const w of t.witnesses)assert.equal(model.sides[w.side].options[w.option].ticks,t.target)
				assert.equal(side.options.length,t.deltas.length)
				for(const [k,d] of t.deltas.entries()){
					assert.notEqual(d,'0')
					assert.equal(BigInt(d)+BigInt(side.options[k].ticks),BigInt(t.target))
				}
			}
		}
	}
}
assert.equal(before.reports.length,after.reports.length)
for(const [i,t] of before.reports.entries()){
	const q=after.reports[i]
	for(const k of ['page','separator','bars','expected','extra'])assert.deepEqual(q[k],t[k])
	assert(t.assigned.every(id=>q.assigned.includes(id)))
}
const key=t=>[t.page,t.staff,...t.bars].join('/')
for(const k of ['local','parallel','uniform']){
	const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
	const prior=hits(old),now=hits(current)
	const lost=[...prior].filter(t=>!now.has(t)),added=[...now].filter(t=>!prior.has(t))
	const replacements=new Set()
	if(k==='local')for(const id of lost){
		// If a different stroke of the same annotated separator bounds
		// this interval, require a one-to-one replacement and identical
		// event IDs, choices, order and durations in every reading.
		const t=old.reports.find(t=>key(t)===id)
		const separator=bar=>{
			const hits=before.reports.filter(q=>q.page===t.page&&q.expected.includes(t.staff)&&q.bars.includes(bar))
			assert.equal(hits.length,1)
			return hits[0].separator
		}
		const same=current.reports.filter(q=>added.includes(key(q))&&q.page===t.page&&q.staff===t.staff&&
			q.bars.every((bar,i)=>bar===t.bars[i]||separator(bar)===separator(t.bars[i])))
		assert.equal(same.length,1,id)
		const [q]=same
		assert(!replacements.has(key(q)))
		replacements.add(key(q))
		const find=(model,z)=>model.sides.find(s=>s.staff===z.staff&&s.bars.join()===z.bars.join())
		const a=find(read(t.page+'.local'),t),b=find(read(t.page+'.systemBars').model,q)
		assert.deepEqual(a.events,b.events)
		assert.deepEqual(a.ids,b.ids)
		assert.deepEqual(a.options,b.options)
		assert.deepEqual(a.readings,b.readings)
		console.log({sameSeparator:[id,key(q)]})
	}
	console.log({k,added,lost})
}
console.log(stats)
