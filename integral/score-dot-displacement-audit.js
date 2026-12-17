'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {review,project}=require('./score-dot-displacement')
const root='data/int-results/',src=root+'integral-chord-rings',dest=root+'integral-dot-displacement'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,moves:0,cuts:0,heads:0,errors:0,links:0,wrong:0,dots:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous.dotDisplacement
	assert.deepEqual(review(input,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const overlay=project(base,trial),r=overlay.relations,g=overlay.res.graph
	assert.equal(JSON.stringify(base.relations),prior)
	assert.equal(g,base.res.graph)
	assert.equal(JSON.stringify(require('./score-review-graph').withDisplacements(input,previous))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	stats.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		const ref=new Map(trace.heads)
		for(const [id,n] of first.heads)assert.equal(ref.get(id),n)
		for(const k of ['stems','beams','ledgerIds'])assert.deepEqual(trace[k],first[k])
		for(const k of ['stems','beams','bars','flags','ledgers','stemBeam'])assert.deepEqual(after[k],before[k])
		assert.deepEqual(after.heads.fp,before.heads.fp.filter(h=>!trial.claims.some(q=>q.head===h.id)))
		assert.equal(before.heads.fp.length-after.heads.fp.length,trial.claims.length)
		assert.equal(after.dots.fp,before.dots.fp)
		assert.deepEqual(after.dots.fpSrc,before.dots.fpSrc)
		assert.equal(after.dots.found,before.dots.found+trial.claims.filter(q=>q.dot!=null).length)
		for(const id of before.dots.foundIds)assert(after.dots.foundIds.includes(id))
		assert.equal(after.heads.tpMain,before.heads.tpMain+trial.claims.length)
		assert.equal(after.headStem.recalled,before.headStem.recalled+trial.claims.length)
		assert.equal(after.headStem.wrong,before.headStem.wrong)
		assert.equal(after.headStem.unverifiable,before.headStem.unverifiable-trial.claims.length)
		for(const id of before.headStem.foundIds)assert(after.headStem.foundIds.includes(id))
		if(!useInkPaths){
			stats.dots+=after.dots.found
			stats.heads+=after.heads.tpMain
			stats.errors+=after.heads.fp.length
			stats.links+=after.headStem.recalled
			stats.wrong+=after.headStem.wrong
		}
		for(const q of trial.claims){
			const n=gt.byId.get(ref.get(q.head)),mass=g.masses[q.dot??q.mass]
			assert.equal(n.cls,'noteheadFull')
			assert(maskAt(n,Math.round(q.point.x),Math.round(q.point.y)))
			assert(n.out.includes(new Map(trace.stems).get(q.stem)))
			const marks=n.out.map(i=>gt.byId.get(i))
			const staff=after.clefTruth.find(t=>t.strict&&t.staff===q.staff).gt
			assert(n.out.includes(staff))
			assert.equal(q.duration,null)
			const priorHead=before.heads.fp.find(h=>h.id===q.head)
			if(q.groupUnresolved){
				assert.equal(priorHead.parent,'tuple')
				assert(marks.some(t=>t.cls==='tuple'&&t.out.includes(priorHead.gt)))
				assert(new Map(trace.beams).get(q.group).some(i=>n.out.includes(i)))
				const ledger=marks.find(t=>t.cls==='legerLine')
				const fragment=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===q.ledger)
				assert(fragment.ledgerHeads.includes(q.head))
				assert(fragment.edges.some(i=>g.edges[i].points.some(([x,y])=>maskAt(ledger,Math.round(x),Math.round(y)))))
			}else{
				const dot=marks.find(t=>t.cls==='augmentationDot')
				assert(maskAt(dot,Math.round(mass.x),Math.round(mass.y)))
				assert.equal(priorHead.gt,dot.id)
				assert(after.dots.foundIds.includes(dot.id))
				const rows=gt.byId.get(staff).out.map(i=>gt.byId.get(i)).filter(n=>n.cls==='staffLine').sort((a,b)=>a.top-b.top)
				assert(n.out.includes(rows[q.row].id))
				assert.equal(q.readings.filter(t=>t.dots===1&&t.ticks===String(duration(gt,n.id,Number(q.unit)))).length,1)
			}
			if(useInkPaths)continue
			stats.moves++
			const cuts=q.evidence.map(i=>{
				const pts=g.edges[i].points
				return pts[Math.floor(pts.length/2)].map(Math.round)
			})
			const [y,x]=mass.runs[0]
			cuts.push([x,y])
			for(const [u,v] of cuts){
				const k=v*im.width+u,ink=im.v[k]
				assert(ink)
				im.v[k]=0
				assert(!review(input,im).claims.some(t=>t.stem===q.stem))
				im.v[k]=ink
				stats.cuts++
			}
		}
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,moves:2,cuts:11,heads:2445,errors:157,links:2422,wrong:1,dots:171})
