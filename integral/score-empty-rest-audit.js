'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {referenceBoundary}=require('./score-reference-boundary')
const {supported}=require('./anchor-cycle')
const root='data/int-results/',dir=root+'score-pen-row-contact/',src=root+'integral-pen-row-contact'
const read=k=>JSON.parse(require('node:fs').readFileSync(dir+k+'.json'))
const single={heads:0,strict:0,open:0,disputed:0,resolved:0}
const stats={slots:0,rests:0,repeats:0,strict:0,clear:0,requested:0}
const key=s=>[s.staff,...s.bars].join()
for(const page of pages){
	const review=read(page+'.review'),trial=review.emptyRest
	assert(trial.conditional&&!trial.reconstructed)
	const model=review.separated?.model||read(page+'.systemBars').model
	const covered=review.ownerJoin.groups.flatMap(g=>g.lines.map(key))
	const slots=model.blocked.filter(s=>!s.events.length&&!covered.includes(key(s)))
	assert.deepEqual(trial.intervals.map(key),slots.map(key))
	stats.slots+=slots.length
	if(!trial.intervals.some(s=>s.evidence)&&!review.singleEvent.groups.length)continue
	const {relations:r,res:{graph:g}}=JSON.parse(require('node:fs').readFileSync(src+'/'+page+'.json'))
	const trace={},evaluation=evalPage(page,src,trace,{useInkPaths:true})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const U=n=>(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
	const separators=gt.nodes.filter(n=>n.cls==='measureSeparator')
	const marks=gt.nodes.filter(n=>/^(notehead|rest)/.test(n.cls))
	const boundaries=referenceBoundary({evaluation,separators,marks,gt,r,U})
	const assignments=review.singleEvent
	assert(assignments.conditional&&!assignments.reconstructed)
	assert.equal(BigInt(assignments.wholeTicks),4n*BigInt(read(page+'.fill').unit))
	const seen=new Set(),heads=new Map(trace.heads)
	for(const group of assignments.groups)for(const {index,resources,allowed} of group){
		assert.equal(allowed.length,1)
		const s=trial.intervals[index]
		if(resources.length>1)single.disputed++
		if(allowed[0]===null){
			assert(s.measureRest)
			if(resources.length>1)single.resolved++
			continue
		}
		const id=heads.get(allowed[0]),n=gt.byId.get(id)
		assert.equal(n?.cls,'noteheadWhole')
		assert(!seen.has(id))
		seen.add(id)
		const staff=evaluation.clefTruth.find(t=>t.staff===s.staff&&t.strict)?.gt
		assert(n.out.includes(staff))
		assert(!n.out.some(j=>gt.byId.get(j).cls==='augmentationDot'))
		single.heads++
		const strict=boundaries(s,{staff,ids:[[id]]})
		if(strict)single.strict++
		if(s.open.some(t=>t.reason!=='head-ownership'))single.open++
		console.log('whole',page,s.staff,s.bars,id,strict)
	}
	for(const [i,s] of trial.intervals.entries()){
		assert.deepEqual(s.open,slots[i].open)
		if(!s.evidence)continue
		assert(s.unassigned&&s.ticks===null)
		const {claims,repeats}=s.evidence
		for(const {path} of claims){
			assert(path.ink.every(k=>im.v[k]))
			assert([...path.seeds,...path.ends].every(k=>path.ink.includes(k)))
		}
		if(repeats.length){
			assert(!s.measureRest&&s.request===null)
			for(const t of repeats){
				const chain=t.edges.map(id=>g.edges.find(e=>e.id===id))
				assert(supported(chain,g.nodes,im))
				const pts=t.masses.flatMap(j=>g.masses[j].lobes).concat(chain.flatMap(e=>[g.nodes[e.a],g.nodes[e.b]]))
				assert(gt.nodes.some(n=>n.cls==='repeat1Bar'&&pts.every(p=>maskAt(n,Math.round(p.x),Math.round(p.y)))))
			}
			stats.repeats++
			continue
		}
		assert(s.measureRest&&claims.length===1)
		const hits=marks.filter(n=>claims[0].path.seeds.every(k=>maskAt(n,k%im.width,Math.floor(k/im.width))))
		assert(hits.length&&hits.every(n=>n.cls==='restWhole'))
		const staff=evaluation.clefTruth.find(t=>t.staff===s.staff&&t.strict)?.gt
		assert(hits.every(n=>n.out.includes(staff)))
		for(const n of hits.slice(1))assert.deepEqual(n.mask,hits[0].mask)
		const strict=boundaries(s,{staff,ids:[[hits[0].id]]})
		stats.rests++
		if(strict){
			stats.strict++
			if(!s.open.length){
				stats.clear++
				if(s.request.targets?.length===1)stats.requested++
			}
		}
		console.log(page,s.staff,s.bars,hits.map(t=>t.id),strict,s.open.map(t=>t.reason),s.request.targets)
	}
}
console.log(stats)
assert.deepEqual(stats,{slots:40,rests:12,repeats:1,strict:9,clear:8,requested:6})
console.log(single)
assert.deepEqual(single,{heads:12,strict:12,open:2,disputed:1,resolved:1})
