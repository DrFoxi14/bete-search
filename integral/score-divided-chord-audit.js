'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {review,project}=require('./score-divided-chord')
const root='data/int-results/',src=root+'integral-ledger-order',dest=root+'integral-divided-chord'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const combined=root+'integral-review-graph'
fs.mkdirSync(combined,{recursive:true})
const totals=[{},{}]
const stats={pages:0,chords:0,dots:0,cuts:0,heads:0,errors:0,links:0,wrong:0,ledgers:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const m=read(root+'score-pen-row-contact/'+page+'.fill')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous.dividedChord
	assert.deepEqual(review(input,im,previous,m),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const overlay=project(base,trial),r=overlay.relations,g=overlay.res.graph
	assert.equal(JSON.stringify(base.relations),prior)
	assert.equal(g,base.res.graph)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const full=require('./score-review-graph').beforeRings(input,previous)
	fs.writeFileSync(combined+'/'+page+'.json',JSON.stringify(full))
	fs.copyFileSync(src+'/'+page+'.meta.json',combined+'/'+page+'.meta.json')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	stats.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		const both={ledgerIds:[]},joint=evalPage(page,combined,both,{useInkPaths})
		for(const k of ['heads','stems','beams'])for(const [id,value] of trace[k])assert.deepEqual(both[k].find(t=>t[0]===id)?.[1],value)
		assert.deepEqual(both.ledgerIds,trace.ledgerIds)
		for(const k of ['heads','stems','beams','bars','flags','dots','ledgers','headStem','stemBeam']){
			const delta=['heads','stems','headStem'].includes(k)?2*previous.rowForks.proposals.length:0
			const found=t=>t.tpMain??t.found??t.recalled
			assert.equal(found(joint[k])-found(after[k]),delta)
			for(const field of ['fp','wrong','unverifiable'])assert.deepEqual(joint[k][field],after[k][field])
			const total=totals[Number(useInkPaths)]
			total[k]=(total[k]||0)+found(joint[k])
		}
		const ref=new Map(trace.heads)
		for(const [id,n] of first.heads)assert.equal(ref.get(id),n)
		for(const k of ['stems','beams','ledgerIds'])assert.deepEqual(trace[k],first[k])
		for(const k of ['stems','beams','bars','flags','dots','ledgers','stemBeam'])assert.deepEqual(after[k],before[k])
		assert.deepEqual(after.heads.fp,before.heads.fp)
		assert.equal(after.heads.tpMain,before.heads.tpMain+trial.claims.length)
		assert.equal(after.headStem.recalled,before.headStem.recalled+trial.claims.length)
		assert.equal(after.headStem.wrong,before.headStem.wrong)
		assert.equal(after.headStem.unverifiable,before.headStem.unverifiable)
		for(const id of before.headStem.foundIds)assert(after.headStem.foundIds.includes(id))
		if(!useInkPaths){
			stats.heads+=after.heads.tpMain
			stats.errors+=after.heads.fp.length
			stats.links+=after.headStem.recalled
			stats.wrong+=after.headStem.wrong
			stats.ledgers+=after.ledgers.found
		}
		for(const q of trial.claims){
			const s=r.stems.find(s=>s.id===q.stem),stem=new Map(trace.stems).get(s.id)
			const dots=r.signals.find(t=>t.dotOwners&&t.heads.includes(q.inner)).dotOwners
			assert.equal(new Set(dots.map(t=>t.mass)).size,2)
			const times=new Set()
			for(const [i,p] of q.parts.entries()){
				const h=r.heads.find(h=>h.id===s.heads[i]),n=gt.byId.get(ref.get(h.id))
				assert.equal(n.cls,'noteheadHalf')
				assert.equal(h.duration,null)
				assert(n.out.includes(stem))
				assert(after.clefTruth.some(t=>t.strict&&t.staff===q.staff&&n.out.includes(t.gt)))
				// The chord centre can lie on staff ink inside a hollow head.
				// Require both paper regions to touch the annotated outline.
				for(const j of p.faces){
					const f=g.faces[j]
					assert(f.runs.some(([y,l,z])=>maskAt(n,l-1,y)||maskAt(n,z+1,y)))
				}
				const marks=n.out.map(j=>gt.byId.get(j))
				const dot=marks.filter(t=>t.cls==='augmentationDot'),mass=g.masses[p.dot]
				assert.equal(dot.length,1)
				assert(maskAt(dot[0],Math.round(mass.x),Math.round(mass.y)))
				assert(dots.some(t=>t.head===h.id&&t.mass===p.dot))
				const lines=marks.filter(t=>t.cls==='legerLine')
				assert.equal(lines.length,i)
				if(i){
					assert(maskAt(lines[0],Math.round(h.x),Math.round(h.y)))
					assert.deepEqual(r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.ledger).ledgerHeads,[h.id])
				}
				times.add(String(duration(gt,n.id,q.unit)))
				if(!useInkPaths)stats.dots++
			}
			assert.equal(times.size,1)
			assert.equal(q.readings.filter(t=>times.has(t.ticks)&&t.dots.length===2).length,1)
			assert(q.unassigned&&q.duration===null)
			if(useInkPaths)continue
			stats.chords++
			for(const part of q.parts){
				const [y,x]=g.masses[part.dot].runs[0]
				const pts=part.faces.map(i=>{const [v,u]=g.faces[i].runs[0];return [u,v]})
				for(const [u,v] of [...pts,[x,y],[Math.round(part.point.x),Math.round(part.point.y)]]){
					const k=v*im.width+u,ink=im.v[k]
					im.v[k]=ink?0:255
					assert(!review(input,im,previous,m).claims.some(t=>t.stem===s.id))
					im.v[k]=ink
					stats.cuts++
				}
			}
		}
	}
}
console.log(stats,totals)
assert.deepEqual(stats,{pages:15,chords:1,dots:2,cuts:8,heads:2439,errors:159,links:2416,wrong:1,ledgers:439})
