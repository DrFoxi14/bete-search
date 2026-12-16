'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=require('./pen-flag-stages').comparison(process.argv.slice(2))
const {candidates,apply}=require('./'+stages[1])
const {parse,maskAt}=require('../tools/muscima/mung')
const delta={heads:0,stems:0,addedFlags:0,unverifiable:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [input,after]=stages.map(k=>read('integral-'+k+'/'+page))
	const proofs=candidates(input,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const p of proofs)apply(input,p)
	if(proofs.length&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	assert.deepEqual(input,after)
	const model=read('score-'+stages[1]+'/'+page+'.fill')
	const retired=read('score-'+stages[1]+'/'+page+'.retired')
	const evidence=read('score-'+stages[1]+'/'+page+'.evidence')
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const p of proofs){
		const owner=evidence.find(q=>q.stem===p.stem)
		assert.equal(owner.duration,null)
		assert(owner.options.some(q=>!q.flag))
		if(stages[1]==='pen-flag-open-arm'||stages[1]==='pen-flag-stitch'||stages[1]==='pen-flag-shared-end'){
			assert.deepEqual(input.relations.links,read('integral-'+stages[0]+'/'+page).relations.links)
			continue
		}
		assert(retired.some(q=>q.flagOwner===p.stem&&q.event.stem===p.other))
		assert(model.open.some(q=>q.staff===p.staff&&q.reason==='note-or-flag'&&q.ref===p.other))
		assert(!model.vars.some(q=>q.kind==='stem'&&q.ref===p.other))
		assert.equal(owner.priorFlagOwner.stem,p.stem)
	}
	delta.addedFlags+=proofs.length
	for(const useInkPaths of [true,false]){
		const [a,b]=stages.map(k=>{
			const trace={flagLinks:[],ledgerIds:[]}
			const report=evalPage(page,root+'integral-'+k,trace,{useInkPaths})
			return {trace,...report}
		})
		const {flagLinks:old,...before}=a.trace,{flagLinks:now,...current}=b.trace
		assert.deepEqual(before,current,page)
		const H=new Map(current.heads),S=new Map(current.stems)
		for(const [id,k,level] of old)assert(now.some(([i,j,n])=>id===i&&k===j&&n>=level))
		assert.equal(now.length-old.length,proofs.length)
		assert.equal(a.flags.fp,b.flags.fp)
		assert.equal(b.flags.found-a.flags.found,proofs.length)
		for(const p of proofs){
			const h=byId.get(H.get(p.head)),stem=S.get(p.stem)
			assert(h.out.includes(stem))
			const flags=h.out.map(k=>byId.get(k)).filter(n=>n.cls.startsWith('flag'))
			const links=now.filter(([i])=>i===p.stem)
			assert.equal(flags.length,links.length)
			for(const n of flags){
				const level=n.cls.startsWith('flag8th')?1:n.cls.startsWith('flag16th')?2:undefined
				assert(level&&links.some(([,k,l])=>k===n.id&&level===l))
			}
			const mark=flags.find(n=>n.cls.startsWith('flag8th'))
			const points=p.arm.edges.flatMap(k=>after.res.graph.edges[k].points)
			const inside=([x,y])=>maskAt(mark,Math.round(x),Math.round(y))
			const outside=points.filter(q=>!inside(q))
			assert(points.length)
			if(stages[1]==='pen-flag-shared-end'){
				assert(p.arm.edges.every(k=>after.res.graph.edges[k].points.some(inside)))
				const rows=nodes.filter(n=>n.cls==='staffLine')
				for(const [x,y] of outside)assert(rows.some(n=>maskAt(n,Math.round(x),Math.round(y))))
				if(useInkPaths&&outside.length)console.log(page,'outside flag on staff line',outside)
			}else assert.equal(outside.length,0)
			const event=evidence.find(q=>q.stem===p.stem)
			const dots=h.out.filter(i=>byId.get(i).cls==='augmentationDot').length
			assert(event.options.some(q=>q.flag===flags.length&&!q.count&&!q.hollow&&q.d===dots))
			if(useInkPaths)console.log(page,h.id,stem,flags.map(n=>n.id),points.length)
		}
		for(const k of ['bars','beams','dots','stemBeam'])assert.deepEqual(a[k],b[k],page+' '+k)
		assert.deepEqual(a.headStem.foundIds,b.headStem.foundIds)
		assert.deepEqual(a.headStem.wrongEx,b.headStem.wrongEx)
		for(const k of ['heads','stems','unverifiable']){
			const count=e=>k==='unverifiable'?e.headStem.unverifiable:e[k].fp.length
			assert(count(a)>=count(b))
			if(useInkPaths)delta[k]+=count(a)-count(b)
		}
	}
}
console.log({pages:pages.length,delta})
