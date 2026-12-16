'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-paired-leaves')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const missing=[],found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['flag-window','paired-leaves']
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
	assert(traces[0].ledgerIds.every(i=>traces[1].ledgerIds.includes(i)))
	assert.equal(after.ledgers.found,before.ledgers.found+proofs.filter(p=>p.ledger!==null).length)
	assert.equal(after.ledgers.fp.length,before.ledgers.fp.length)
	for(const k of ['headStem','stemBeam','beams'])assert(before[k].foundIds.every(i=>after[k].foundIds.includes(i)))
	assert.equal(before.headStem.wrong,after.headStem.wrong)
	assert.equal(before.stemBeam.wrong,after.stemBeam.wrong)
	const added=proofs.length
	for(const k of ['heads','stems'])assert.equal(after[k].fp.length,before[k].fp.length)
	assert.deepEqual(before.flags,after.flags)
	assert.equal(after.heads.tpMain,before.heads.tpMain+2*added)
	assert.equal(after.headStem.recalled,before.headStem.recalled+2*added)
	assert.equal(after.stems.found,before.stems.found+added)
	assert.equal(after.stemBeam.recalled,before.stemBeam.recalled)
	assert(after.stemBeam.beamCount.wrong<=before.stemBeam.beamCount.wrong)
	if(proofs.length){
		const m=read('score-pen-paired-leaves/'+page+'.fill')
		assert.equal(after.heads.tpSmall,before.heads.tpSmall)
		for(const p of proofs){
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.shaft===p.shaft))
			}
			apply(a,p)
			const r=a.relations,signal=r.signals.at(-1),id=signal.stems[0]
			const stem=gt.byId.get(new Map(traces[1].stems).get(id))
			const owners=stem.in.filter(i=>gt.byId.get(i).cls.startsWith('notehead'))
			const heads=signal.heads.map(i=>new Map(traces[1].heads).get(i))
			assert.deepEqual([...owners].sort(),[...heads].sort())
			const vars=m.vars.filter(t=>t.kind==='stem'&&t.ref===id)
			assert.equal(vars.length,1)
			const [t]=vars
			assert.deepEqual(t.heads,signal.heads)
			assert.equal(t.duration,null)
			assert(t.retained.some(i=>!t.choices[i].flag&&!t.choices[i].count&&!t.choices[i].hollow))
			const ledgers=[]
			for(const [k,hid] of signal.heads.entries()){
				const h=gt.byId.get(heads[k]),target=r.heads.find(q=>q.id===hid)
				assert.equal(h.cls,'noteheadFull')
				assert(h.out.includes(stem.id))
				assert(maskAt(h,Math.round(target.x),Math.round(target.y)))
				assert.deepEqual(target.stems,[id])
				if(p.ledger!==null&&k===1){
					const line=r.unexplained.find(q=>q.kind==='trăsătură'&&q.id===p.ledger)
					assert.deepEqual(line.ledgerHeads,[hid])
					const hits=h.out.map(i=>gt.byId.get(i)).filter(n=>n.cls==='legerLine'&&traces[1].ledgerIds.includes(n.id)&&
						line.edges.every(i=>a.res.graph.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
					assert.equal(hits.length,1)
					ledgers.push(hits[0].id)
				}
			}
			found.push({page,stem:stem.id,heads,ledgers})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
fs.writeFileSync(root+'paired-pairs.json',JSON.stringify(missing))
const gaps=Object.fromEntries(['head','stem','both','link'].map(k=>[k,missing.filter(t=>t.category===k).length]))
console.dir({totals,found,gaps},{depth:null})
