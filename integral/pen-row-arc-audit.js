'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const {candidates,apply}=require('./pen-row-arc')
const root='data/int-results/',totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=['flag-return-row','row-arc'].map((name,i)=>{
		const dir=root+'integral-pen-'+name,trace={flagLinks:[]}
		const e=evalPage(page,dir,trace,{useInkPaths:true})
		const d=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
		const read=k=>JSON.parse(fs.readFileSync(root+'score-pen-'+name+'/'+page+'.'+k+'.json'))
		const m=read('fill'),checks=compare(d,trace,gt,m,read('voices'),read('ordered'),{chords:true})
		for(const [k,n] of Object.entries({heads:e.heads.tpMain,headFP:e.heads.fp.length,flags:e.flags.found,flagFP:e.flags.fp,
			stems:e.stems.found,stemFP:e.stems.fp.length,beams:e.beams.found,beamFP:e.beams.fp.length,
			stemOk:e.flags.stemOk,levelOk:e.flags.levelOk,links:e.headStem.recalled,wrong:e.headStem.wrong,
			contacts:e.stemBeam.recalled,wrongContact:e.stemBeam.wrong,sides:checks.filter(q=>q.matches.length).length}))
			totals[i][k]=(totals[i][k]||0)+n
		return {trace,e,d,m,checks}
	})
	const proofs=candidates(a.d,im),n=proofs.filter(p=>p.kind==='flags').length
	for(const key of ['dots','bars','ledgers'])assert.deepEqual(a.e[key],b.e[key])
	for(const key of ['heads','stems','beams'])for(const [id,ref] of a.trace[key])assert.deepEqual(new Map(b.trace[key]).get(id),ref)
	for(const key of ['headStem','stemBeam']){
		assert.equal(a.e[key].wrong,b.e[key].wrong)
		assert.deepEqual(new Set(a.e[key].foundIds),new Set(b.e[key].foundIds))
	}
	for(const key of ['heads','stems','beams'])assert.equal(a.e[key].fp.length,b.e[key].fp.length+n)
	assert.equal(a.e.flags.fp,b.e.flags.fp)
	assert.equal(b.e.flags.found,a.e.flags.found+2*n)
	for(const id of a.e.flags.foundIds)assert(b.e.flags.foundIds.includes(id))
	for(const old of a.checks)for(const match of old.matches){
		const now=b.checks.find(q=>q.staff===old.staff&&q.bars.join()===old.bars.join())
		assert(now.matches.some(q=>JSON.stringify(q.ids)===JSON.stringify(match.ids)&&q.ticks===match.ticks&&q.staff===match.staff))
	}
	for(const p of proofs){
		if(p.kind==='flags'){
			const s=b.d.relations.stems.find(t=>t.id===p.stem)
			const h=gt.byId.get(new Map(b.trace.heads).get(s.heads[0]))
			assert(h.out.includes(new Map(b.trace.stems).get(p.stem)))
			const t=b.m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
			for(const level of [1,2]){
				const found=b.trace.flagLinks.filter(([id,ref,k])=>id===p.stem&&k===level&&h.out.includes(ref))
				assert.equal(found.length,1)
				assert(gt.byId.get(found[0][1]).cls.startsWith(level===1?'flag8th':'flag16th'))
				assert(t.retained.some(i=>t.choices[i].flag===level))
			}
			const saved=b.d.relations.signals.find(t=>t.source==='pen-row-arc'&&t.proof.stem===s.id&&t.prior).prior
			assert.deepEqual(saved.beam,a.d.relations.beams.find(t=>t.id===p.beam))
			assert.deepEqual(saved.peer,a.d.relations.stems.find(t=>t.id===p.peer))
		}else{
			const hits=gt.nodes.filter(q=>q.cls.startsWith('rest')&&p.edges.every(i=>a.d.res.graph.edges[i].points.some(([x,y])=>maskAt(q,Math.round(x),Math.round(y)))))
			assert.equal(hits.length,1)
			assert.equal(hits[0].cls,'rest8th')
		}
		for(const i of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(t=>t.edges.includes(i)))
		}
		apply(a.d,p)
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
}
console.log(totals)
