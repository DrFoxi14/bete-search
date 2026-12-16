'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-gap-turn')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['bar-chain','gap-turn']
	const [a,b]=stages.map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im),traces=[{ledgerIds:[]},{ledgerIds:[]}]
	const [before,after]=stages.map((k,i)=>{
		const t=evalPage(page,root+'integral-pen-'+k,traces[i],{useInkPaths:true})
		for(const [key,value] of Object.entries({heads:t.heads.tpMain,headFP:t.heads.fp.length,stems:t.stems.found,
			stemFP:t.stems.fp.length,links:t.headStem.recalled,wrong:t.headStem.wrong,beams:t.beams.found,beamFP:t.beams.fp.length,
			ledgers:t.ledgers.found,ledgerFP:t.ledgers.fp.length}))totals[i][key]=(totals[i][key]||0)+value
		return t
	})
	for(const k of ['bars','dots','flags'])assert.deepEqual(before[k],after[k])
	for(const k of ['heads','stems']){
		const current=new Map(traces[1][k])
		for(const [id,ref] of traces[0][k])assert.equal(current.get(id),ref)
		assert(after[k].fp.every(t=>before[k].fp.some(q=>q.id===t.id)))
	}
	assert.deepEqual(traces[0].ledgerIds,traces[1].ledgerIds)
	for(const k of ['headStem','stemBeam','beams'])assert(before[k].foundIds.every(i=>after[k].foundIds.includes(i)))
	assert.equal(before.headStem.wrong,after.headStem.wrong)
	assert.equal(before.stemBeam.wrong,after.stemBeam.wrong)
	const added=proofs.filter(p=>p.kind==='turn').length
	assert.equal(after.heads.tpMain,before.heads.tpMain+added)
	assert.equal(after.headStem.recalled,before.headStem.recalled+added)
	assert.equal(after.stems.found,before.stems.found+added)
	if(proofs.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const model=read('score-pen-gap-turn/'+page+'.fill')
		for(const p of proofs){
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.kind===p.kind&&t.edges.includes(k)))
			}
			apply(a,p)
			const r=a.relations,signal=r.signals.at(-1)
			const staff=after.clefTruth.find(t=>t.staff===p.staff&&t.strict)?.gt
			if(p.kind==='turn'){
				const id=signal.stems[0],h=signal.heads[0]
				const stem=new Map(traces[1].stems).get(id),head=gt.byId.get(new Map(traces[1].heads).get(h))
				assert(maskAt(head,...p.point.map(Math.round)))
				assert(head.out.includes(stem)&&head.out.includes(staff))
				assert(r.heads.find(q=>q.id===h).stems.includes(id)&&r.stems.find(q=>q.id===id).heads.includes(h))
				assert(r.links.headStem.some(q=>q.headId===h&&q.stemId===id))
				found.push({page,head:head.id,stem})
			}else{
				const hits=gt.nodes.filter(n=>n.cls==='restQuarter'&&n.out.includes(staff)&&p.edges.every(k=>
					a.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
				assert.equal(hits.length,1)
				const event=model.vars.find(t=>t.kind==='rest'&&t.ref===signal.symbol)
				assert.deepEqual(event.retained.map(i=>event.choices[i].reading),['rest','unassigned'])
				assert.equal(event.duration,null)
				found.push({page,rest:hits[0].id})
			}
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
console.dir({totals,found},{depth:null})
