'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {parse}=require('../tools/muscima/mung')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const root='data/muscima-pp',results='data/int-results'
const read=f=>JSON.parse(fs.readFileSync(f+'.json','utf8'))
const summary=[],totals=[{},{}]
const diff=(a,b)=>a.filter(id=>!b.includes(id))
for(const p of pages){
	const [a,b]=['D5','integral-shared'].map(t=>read(root+'/eval/'+t+'/v1/'+p))
	const base=read(root+'/out/D5/'+p),next=read(results+'/integral-shared/'+p)
	assert.deepEqual(base.brain,next.brain)
	for(const k of ['L4','flags','dots','staves','bars','ledgers','clefTruth'])assert.deepEqual(a[k],b[k],p+' '+k)
	for(const k of ['heads','stems','beams']){
		const fp=t=>t[k].fp.map(f=>f.id)
		assert.deepEqual(diff(fp(b),fp(a)),[],p+' new false '+k)
	}
	for(const k of ['headStem','stemBeam','beams'])assert.deepEqual(diff(a[k].foundIds,b[k].foundIds),[],p+' lost '+k)
	for(const k of ['headStem','stemBeam']){
		assert(b[k].wrong<=a[k].wrong)
		assert(b[k].unverifiable<=a[k].unverifiable)
	}
	assert(b.stemBeam.beamCount.wrong<=a.stemBeam.beamCount.wrong)
	assert(b.stems.found>=a.stems.found)
	assert.deepEqual(diff(b.heads.fn.map(g=>g.id),a.heads.fn.map(g=>g.id)),[])
	const heads=read(results+'/'+p+'.candidates').filter(c=>c.stemPath)
	const bridges=read(results+'/'+p+'.cycles')
	const {byId}=parse(root+'/mung/v2.0/data/annotations/'+p+'.xml')
	const gained=diff(a.heads.fn.map(g=>g.id),b.heads.fn.map(g=>g.id))
	const hs=diff(b.headStem.foundIds,a.headStem.foundIds)
	const sb=diff(b.stemBeam.foundIds,a.stemBeam.foundIds)
	assert.equal(heads.length,gained.length)
	assert.equal(heads.length,b.heads.tpMain-a.heads.tpMain)
	assert.equal(heads.length,hs.length)
	for(const c of heads){
		const [x,y]=c.xy
		const hits=gained.filter(id=>{
			const n=byId.get(id),i=x-n.left,j=y-n.top
			return i>=0&&j>=0&&i<n.w&&j<n.h&&n.mask[j*n.w+i]
		})
		assert.equal(hits.length,1,p+' exact mask')
		c.reference=hits[0]
		assert(hs.some(pair=>pair.startsWith(c.reference+':')))
	}
	assert.equal(new Set(heads.map(h=>h.reference)).size,gained.length)
	summary.push({page:p,heads,bridges,hs,sb,beams:diff(b.beams.foundIds,a.beams.foundIds)})
	for(const [i,t] of [a,b].entries()){
		const row={heads:t.heads.tpMain,totalHeads:t.heads.gtMain,falseHeads:t.heads.fp.length,stems:t.stems.found,totalStems:t.stems.gt,falseStems:t.stems.fp.length,
			beams:t.beams.found,totalBeams:t.beams.gt,falseBeams:t.beams.fp.length,headStem:t.headStem.recalled,wrongHS:t.headStem.wrong,
			stemBeam:t.stemBeam.recalled,wrongSB:t.stemBeam.wrong,wrongCounts:t.stemBeam.beamCount.wrong}
		for(const [k,v] of Object.entries(row))totals[i][k]=(totals[i][k]||0)+v
	}
}
fs.writeFileSync(results+'/shared.json',JSON.stringify({totals,summary},null,'\t'))
console.table(totals)
