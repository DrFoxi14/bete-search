'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-loose-fork')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const pending=[[],[]],found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['row-bend','loose-fork']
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
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const [i,input] of [a,b].entries()){
		const stems=new Map(traces[i].stems),heads=new Map(traces[i].heads.map(([h,n])=>[n,h]))
		for(const s of input.relations.stems.filter(t=>!t.heads.length)){
			const ref=gt.byId.get(stems.get(s.id))
			const owners=ref?.in.map(k=>gt.byId.get(k)).filter(n=>n.cls.startsWith('notehead'))||[]
			pending[i].push({page,stem:s.id,ref:ref?.id??null,owners:owners.map(n=>({id:n.id,detected:heads.has(n.id)}))})
		}
	}
	for(const k of ['bars','dots','flags'])assert.deepEqual(before[k],after[k])
	for(const k of ['heads','stems']){
		const current=new Map(traces[1][k])
		for(const [id,ref] of traces[0][k])assert.equal(current.get(id),ref)
		assert(after[k].fp.every(t=>before[k].fp.some(q=>q.id===t.id)))
	}
	assert(traces[0].ledgerIds.every(i=>traces[1].ledgerIds.includes(i)))
	assert.equal(before.ledgers.fp.length,after.ledgers.fp.length)
	const fresh=proofs.filter(p=>!a.relations.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.ledger).class)
	assert.equal(after.ledgers.found,before.ledgers.found+fresh.length)
	for(const k of ['headStem','stemBeam','beams'])assert(before[k].foundIds.every(i=>after[k].foundIds.includes(i)))
	assert.equal(before.headStem.wrong,after.headStem.wrong)
	assert.equal(before.stemBeam.wrong,after.stemBeam.wrong)
	const added=proofs.length
	assert.equal(after.heads.tpMain,before.heads.tpMain+added)
	assert.equal(after.headStem.recalled,before.headStem.recalled+added)
	assert.equal(after.stems.found,before.stems.found)
	if(proofs.length){
		assert.equal(after.heads.tpSmall,before.heads.tpSmall)
		for(const p of proofs){
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem&&t.edges.includes(k)))
			}
			apply(a,p)
			const r=a.relations,signal=r.signals.at(-1)
			const staff=after.clefTruth.find(t=>t.staff===p.staff&&t.strict)?.gt
			const id=signal.stems[0],h=signal.heads[0]
			const stem=new Map(traces[1].stems).get(id),head=gt.byId.get(new Map(traces[1].heads).get(h))
			const target=r.heads.find(q=>q.id===h)
			assert(maskAt(head,Math.round(target.x),Math.round(target.y)))
			assert(head.out.includes(stem)&&head.out.includes(staff))
			assert(target.stems.includes(id)&&r.stems.find(q=>q.id===id).heads.includes(h))
			assert(r.links.headStem.some(q=>q.headId===h&&q.stemId===id))
			assert.equal(target.duration,null)
			const ledger=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.ledger)
			assert(ledger.ledgerHeads.includes(h))
			assert((signal.prior.ledgerHeads||[]).every(k=>ledger.ledgerHeads.includes(k)))
			const hits=head.out.map(i=>gt.byId.get(i)).filter(n=>n.cls==='legerLine'&&traces[1].ledgerIds.includes(n.id)&&
				p.pair.every(k=>a.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert.equal(hits.length,1)
			found.push({page,head:head.id,stem,ledger:hits[0].id})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
fs.writeFileSync(root+'loose-fork-pending.json',JSON.stringify(pending))
const pendingCounts=pending.map(rows=>({total:rows.length,matched:rows.filter(t=>t.ref!=null).length,
	missing:rows.filter(t=>t.owners.some(n=>!n.detected)).length,known:rows.filter(t=>t.owners.some(n=>n.detected)).length}))
console.dir({totals,found,pendingCounts},{depth:null})
