'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-fork-turn')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const discrepancies=[],found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['cross-sign','fork-turn']
	const [a,b]=stages.map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im),traces=[{ledgerIds:[]},{ledgerIds:[]}]
	const [before,after]=stages.map((k,i)=>{
		const t=evalPage(page,root+'integral-pen-'+k,traces[i],{useInkPaths:true})
		for(const [key,value] of Object.entries({small:t.heads.tpSmall,flags:t.flags.found,flagFP:t.flags.fp,level:t.flags.levelOk,heads:t.heads.tpMain,headFP:t.heads.fp.length,stems:t.stems.found,
			stemFP:t.stems.fp.length,links:t.headStem.recalled,wrong:t.headStem.wrong,beams:t.beams.found,beamFP:t.beams.fp.length,
			ledgers:t.ledgers.found,ledgerFP:t.ledgers.fp.length}))totals[i][key]=(totals[i][key]||0)+value
		return t
	})
	for(const k of ['bars','dots'])assert.deepEqual(before[k],after[k])
	for(const k of ['heads','stems']){
		const current=new Map(traces[1][k])
		for(const [id,ref] of traces[0][k])assert.equal(current.get(id),ref)
		assert(after[k].fp.every(t=>before[k].fp.some(q=>q.id===t.id)))
	}
	assert.deepEqual(traces[0].ledgerIds,traces[1].ledgerIds)
	for(const k of ['headStem','stemBeam','beams'])assert(before[k].foundIds.every(i=>after[k].foundIds.includes(i)))
	assert.equal(before.headStem.wrong,after.headStem.wrong)
	assert.equal(before.stemBeam.wrong,after.stemBeam.wrong)
	// Diagnostic only. Mask overlap cannot create a missing reference edge.
	if(after.headStem.wrong){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const heads=new Map(traces[1].heads),stems=new Map(traces[1].stems)
		const prior=discrepancies.length
		for(const link of b.relations.links.headStem){
			const h=gt.byId.get(heads.get(link.headId)),s=gt.byId.get(stems.get(link.stemId))
			if(!h||!s||h.out.includes(s.id))continue
			let overlap=0
			for(let y=h.top;y<h.top+h.h;y++)for(let x=h.left;x<h.left+h.w;x++)
				if(maskAt(h,x,y)&&maskAt(s,x,y))overlap++
			const owners=s.in.map(i=>gt.byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
			const common=h.out.filter(i=>gt.byId.get(i).cls==='beam'&&owners.length&&owners.every(n=>n.out.includes(i)))
			discrepancies.push({page,head:h.id,stem:s.id,overlap,owners:owners.map(n=>n.id),common})
		}
		assert.equal(discrepancies.length-prior,after.headStem.wrong)
	}
	const added=proofs.length
	assert.equal(after.heads.tpMain,before.heads.tpMain)
	assert.equal(after.heads.tpSmall,before.heads.tpSmall+added)
	assert.equal(after.flags.fp,before.flags.fp)
	assert.equal(after.flags.levelOk,before.flags.levelOk+2*added)
	assert.equal(after.flags.found,before.flags.found+2*added)
	assert(before.flags.foundIds.every(i=>after.flags.foundIds.includes(i)))
	assert.equal(after.headStem.recalled,before.headStem.recalled)
	assert.equal(after.headStem.ok,before.headStem.ok+added)
	assert.equal(after.stems.found,before.stems.found+added)
	if(proofs.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const model=read('score-pen-fork-turn/'+page+'.fill')
		for(const p of proofs){
			for(const k of [...p.edges,...p.arc.edges]){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.head===p.head&&(t.edges.includes(k)||t.arc?.edges.includes(k))))
			}
			apply(a,p)
			const r=a.relations,signal=r.signals.at(-1)
			const staff=after.clefTruth.find(t=>t.staff===p.staff&&t.strict)?.gt
			const id=signal.stems[0],h=signal.heads[0]
			const stem=new Map(traces[1].stems).get(id),head=gt.byId.get(new Map(traces[1].heads).get(h))
			assert(maskAt(head,...p.point.map(Math.round)))
			assert(head.out.includes(stem)&&head.out.includes(staff))
			assert(r.heads.find(q=>q.id===h).stems.includes(id)&&r.stems.find(q=>q.id===id).heads.includes(h))
			assert(r.links.headStem.some(q=>q.headId===h&&q.stemId===id))
			const parent=gt.byId.get(new Map(traces[1].heads).get(p.arc.target))
			assert(parent.out.includes(head.id))
			const marks=head.out.map(i=>gt.byId.get(i))
			const hits=(n,i)=>a.res.graph.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))
			const flags=p.flags.map(i=>marks.filter(n=>n.cls.startsWith('flag')&&r.unexplained.find(q=>q.id===i&&q.kind==='trăsătură').edges.every(k=>hits(n,k))).map(n=>n.id))
			assert.deepEqual(flags.map(row=>row.map(i=>gt.byId.get(i).cls)),[['flag8thUp'],['flag16thUp']])
			const arc=marks.filter(n=>n.cls==='slur'&&parent.out.includes(n.id)&&p.arc.edges.every(k=>hits(n,k)))
			assert.equal(arc.length,1)
			assert.equal(model.vars.find(t=>t.kind==='stem'&&t.ref===id).duration,null)
			found.push({page,head:head.id,stem,flags,arc:arc[0].id,parent:parent.id})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
console.dir({totals,found,discrepancies},{depth:null})
