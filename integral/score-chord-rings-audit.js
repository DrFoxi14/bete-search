'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {review,project}=require('./score-chord-rings')
const root='data/int-results/',src=root+'integral-review-graph',dest=root+'integral-chord-rings'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,chords:0,cuts:0,heads:0,errors:0,links:0,wrong:0,spaces:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const m=read(root+'score-pen-row-contact/'+page+'.fill')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous.chordRings
	assert.deepEqual(review(input,im,m),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const overlay=project(base,trial),r=overlay.relations,g=overlay.res.graph
	assert.equal(JSON.stringify(base.relations),prior)
	assert.equal(g,base.res.graph)
	assert.equal(JSON.stringify(require('./score-review-graph').withRings(input,previous))===JSON.stringify(overlay),true)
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
		for(const k of ['stems','beams','bars','flags','dots','ledgers','stemBeam'])assert.deepEqual(after[k],before[k])
		assert.deepEqual(after.heads.fp,before.heads.fp)
		assert.equal(after.heads.tpMain,before.heads.tpMain+2*trial.claims.length)
		assert.equal(after.headStem.recalled,before.headStem.recalled+2*trial.claims.length)
		assert.equal(after.headStem.wrong,before.headStem.wrong)
		assert.equal(after.headStem.unverifiable,before.headStem.unverifiable)
		for(const id of before.headStem.foundIds)assert(after.headStem.foundIds.includes(id))
		if(!useInkPaths){
			stats.heads+=after.heads.tpMain
			stats.errors+=after.heads.fp.length
			stats.links+=after.headStem.recalled
			stats.wrong+=after.headStem.wrong
		}
		for(const q of trial.claims){
			const s=r.stems.find(s=>s.id===q.stem),stem=new Map(trace.stems).get(s.id)
			assert(q.unassigned&&q.duration===null)
			const staff=after.clefTruth.find(t=>t.strict&&t.staff===q.staff).gt
			const rows=gt.byId.get(staff).out.map(i=>gt.byId.get(i)).filter(n=>n.cls==='staffLine').sort((a,b)=>a.top-b.top)
			const times=new Set()
			for(const [i,id] of s.heads.entries()){
				const h=r.heads.find(h=>h.id===id),n=gt.byId.get(ref.get(id))
				assert.equal(n.cls,'noteheadHalf')
				assert.equal(h.duration,null)
				assert(n.out.includes(stem)&&n.out.includes(staff))
				times.add(String(duration(gt,n.id,q.unit)))
				if(!i)continue
				const p=q.parts[i-1],f=g.faces[p.face]
				assert(f.runs.some(([y,l,z])=>maskAt(n,l-1,y)||maskAt(n,z+1,y)))
				const space=n.out.map(j=>gt.byId.get(j)).find(t=>t.cls==='staffSpace')
				assert(maskAt(space,Math.round(h.x),Math.round(h.y)))
				assert.equal(rows.length,5)
				assert.equal(p.space,rows.filter(t=>t.top<h.y).length-1)
				if(!useInkPaths)stats.spaces++
			}
			assert.equal(times.size,1)
			assert.equal(q.readings.length,1)
			assert(times.has(q.readings[0].ticks))
			if(useInkPaths)continue
			stats.chords++
			const cuts=q.evidence.map(i=>{
				const pts=g.edges[i].points
				return pts[Math.floor(pts.length/2)].map(Math.round)
			})
			for(const i of [q.gap,...q.parts.map(p=>p.face)]){
				const [y,x]=g.faces[i].runs[0]
				cuts.push([x,y])
			}
			for(const [x,y] of cuts){
				const k=y*im.width+x,ink=im.v[k]
				im.v[k]=ink?0:255
				assert(!review(input,im,m).claims.some(t=>t.stem===s.id))
				im.v[k]=ink
				stats.cuts++
			}
		}
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,chords:1,cuts:12,heads:2443,errors:159,links:2420,wrong:1,spaces:2})
