'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-opposed-tip')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const missing=[],found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['beam-cell','opposed-tip']
	const [a,b]=stages.map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im),traces=[{ledgerIds:[]},{ledgerIds:[]}]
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
	const added=proofs.length,extensions=proofs.filter(p=>p.extension).length
	assert.equal(after.stems.fp.length,before.stems.fp.length-added)
	assert(before.flags.foundIds.every(i=>after.flags.foundIds.includes(i)))
	assert(after.flags.levelOk>=before.flags.levelOk&&after.flags.fp<=before.flags.fp)
	assert.equal(after.heads.tpMain,before.heads.tpMain)
	assert.equal(after.headStem.recalled,before.headStem.recalled+added)
	assert.equal(after.stems.found,before.stems.found)
	assert.equal(after.stemBeam.recalled,before.stemBeam.recalled+extensions)
	assert(after.stemBeam.beamCount.wrong<=before.stemBeam.beamCount.wrong)
	if(proofs.length){
		const m=read('score-pen-opposed-tip/'+page+'.fill')
		assert.equal(after.heads.tpSmall,before.heads.tpSmall)
		for(const p of proofs){
			for(const k of [...p.edges,...p.extension?.edges||[]]){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem&&(p.edges.includes(k)||t.extension)))
			}
			apply(a,p)
			const r=a.relations,signal=r.signals.at(-1)
			const stem=new Map(traces[1].stems).get(p.stem)
			const h=gt.byId.get(new Map(traces[1].heads).get(p.head))
			assert(h.out.includes(stem))
			assert(before.stems.fp.some(t=>t.id===p.prior))
			assert(!r.stems.some(s=>s.id===p.prior))
			assert(!r.signals.some(t=>t.stems?.includes(p.prior)||t.near?.includes(p.prior)))
			assert(signal.prior.head.stems.includes(p.prior))
			assert.deepEqual(r.heads.find(q=>q.id===p.head).stems,[p.stem])
			assert.deepEqual(r.stems.find(q=>q.id===p.stem).heads,[p.head])
			assert(r.links.headStem.some(q=>q.stemId===p.stem&&q.headId===p.head))
			const t=m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
			assert.equal(t.duration,null)
			assert(!m.vars.some(t=>t.kind==='stem'&&t.ref===p.prior))
			if(p.extension){
				const beams=new Map(traces[1].beams).get(p.extension.beam)
				assert(beams.length===1&&h.out.includes(beams[0]))
				const v=m.vars.find(t=>t.kind==='beam'&&t.ref===p.extension.beam)
				assert(v.retained.some(i=>v.choices[i].take&&v.choices[i].omitStem===p.stem))
				assert(v.retained.some(i=>v.choices[i].take&&v.choices[i].omitStem==null))
			}
			const count=h.out.filter(i=>gt.byId.get(i).cls==='beam').length
			assert(t.retained.some(i=>t.choices[i].count===count&&!t.choices[i].unlinked&&t.choices[i].hollow===(h.cls==='noteheadHalf')))
			found.push({page,stem,head:h.id,count,removed:before.stems.fp.find(t=>t.id===p.prior).src})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
fs.writeFileSync(root+'opposed-pairs.json',JSON.stringify(missing))
const gaps=Object.fromEntries(['head','stem','both','link'].map(k=>[k,missing.filter(t=>t.category===k).length]))
console.dir({totals,found,gaps},{depth:null})
