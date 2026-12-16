'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-flag-window')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const missing=[],found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['opposed-tip','flag-window']
	const [a,b]=stages.map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im),traces=[{ledgerIds:[],flagLinks:[]},{ledgerIds:[],flagLinks:[]}]
	const [before,after]=stages.map((k,i)=>{
		const t=evalPage(page,root+'integral-pen-'+k,traces[i],{useInkPaths:true})
		for(const [key,value] of Object.entries({flags:t.flags.found,flagFP:t.flags.fp,contacts:t.stemBeam.recalled,wrongBeam:t.stemBeam.wrong,heads:t.heads.tpMain,headFP:t.heads.fp.length,stems:t.stems.found,
			stemFP:t.stems.fp.length,links:t.headStem.recalled,wrong:t.headStem.wrong,beams:t.beams.found,beamFP:t.beams.fp.length,
			ledgers:t.ledgers.found,ledgerFP:t.ledgers.fp.length}))totals[i][key]=(totals[i][key]||0)+value
		return t
	})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const seenHeads=new Set(traces[1].heads.map(t=>t[1])),seenStems=new Set(traces[1].stems.map(t=>t[1]))
	const hits=new Set(after.headStem.foundIds),start=missing.length
	for(const h of gt.nodes.filter(n=>['noteheadFull','noteheadHalf','noteheadWhole'].includes(n.cls))){
		const stems=h.out.map(i=>gt.byId.get(i)).filter(n=>n.cls==='stem')
		for(const stem of stems){
			if(hits.has(h.id+':'+stem.id))continue
			const category=!seenHeads.has(h.id)?(!seenStems.has(stem.id)?'both':'head'):!seenStems.has(stem.id)?'stem':'link'
			const entry={page,head:h.id,stem:stem.id,category}
			if(category==='link'){
				entry.otherLinks=stems.filter(n=>hits.has(h.id+':'+n.id)).map(n=>n.id)
				entry.overlap=0
				for(let x=h.left;x<h.left+h.w;x++)for(let y=h.top;y<h.top+h.h;y++)
					if(maskAt(h,x,y)&&maskAt(stem,x,y))entry.overlap++
				entry.owners=stem.in.map(i=>gt.byId.get(i)).filter(n=>n.cls.startsWith('notehead')).map(n=>({
					head:n.id,beams:n.out.filter(i=>gt.byId.get(i).cls==='beam')
				}))
			}
			missing.push(entry)
		}
	}
	assert.equal(missing.length-start,after.headStem.gt-after.headStem.recalled)
	assert.equal(missing.slice(start).filter(t=>t.category==='link').length,after.headStem.bothFound-after.headStem.recalled)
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
	const added=proofs.length,removed=proofs.filter(p=>p.old!==null).length
	for(const k of ['heads','stems'])assert.equal(after[k].fp.length,before[k].fp.length-removed)
	assert(before.flags.foundIds.every(i=>after.flags.foundIds.includes(i)))
	assert.equal(after.flags.fp,before.flags.fp-removed)
	for(const k of ['found','levelOk','stemOk'])assert.equal(after.flags[k],before.flags[k]+added)
	assert.equal(after.heads.tpMain,before.heads.tpMain+added)
	assert.equal(after.headStem.recalled,before.headStem.recalled+added)
	assert.equal(after.stems.found,before.stems.found+added)
	assert.equal(after.stemBeam.recalled,before.stemBeam.recalled)
	assert(after.stemBeam.beamCount.wrong<=before.stemBeam.beamCount.wrong)
	if(proofs.length){
		const m=read('score-pen-flag-window/'+page+'.fill')
		assert.equal(after.heads.tpSmall,before.heads.tpSmall)
		for(const p of proofs){
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.shaft===p.shaft))
			}
			apply(a,p)
			const r=a.relations,signal=r.signals.at(-1),id=signal.stems[0],head=signal.heads[0]
			const stem=new Map(traces[1].stems).get(id),h=gt.byId.get(new Map(traces[1].heads).get(head))
			const flags=traces[1].flagLinks.filter(t=>t[0]===id)
			assert.equal(flags.length,1)
			const flag=flags[0][1]
			assert.equal(gt.byId.get(flag).cls,'flag8thDown')
			assert(h.out.includes(stem)&&h.out.includes(flag))
			assert(maskAt(h,...p.point.map(Math.round)))
			assert.deepEqual(r.heads.find(q=>q.id===head).stems,[id])
			assert.deepEqual(r.stems.find(q=>q.id===id).heads,[head])
			const t=m.vars.find(t=>t.kind==='stem'&&t.ref===id)
			assert.equal(t.duration,null)
			assert(t.retained.some(i=>t.choices[i].flag===1&&!t.choices[i].unlinked&&!t.choices[i].hollow))
			if(p.old!==null){
				assert(before.stems.fp.some(t=>t.id===p.old))
				assert(before.heads.fp.some(t=>t.id===signal.prior.head.id))
				assert(!m.vars.some(t=>t.kind==='stem'&&t.ref===p.old))
			}
			found.push({page,stem,head:h.id,flag})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
fs.writeFileSync(root+'window-pairs.json',JSON.stringify(missing))
const gaps=Object.fromEntries(['head','stem','both','link'].map(k=>[k,missing.filter(t=>t.category===k).length]))
console.dir({totals,found,gaps},{depth:null})
