'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-shaft-end')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const found=[],conflicts=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['bar-link','shaft-end'].map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	const traces=[{},{}]
	const [before,after]=['bar-link','shaft-end'].map((k,i)=>evalPage(page,root+'integral-pen-'+k,traces[i],{useInkPaths:true}))
	for(const [i,t] of [before,after].entries()){
		const count=totals[i]
		for(const [key,n] of Object.entries({heads:t.heads.tpMain,total:t.heads.gtMain,falseHeads:t.heads.fp.length,
			links:t.headStem.recalled,wrong:t.headStem.wrong,unverifiable:t.headStem.unverifiable,
			stems:t.stems.found,beams:t.beams.found}))count[key]=(count[key]||0)+n
	}
	for(const key of ['heads','stems']){
		const current=new Map(traces[1][key])
		for(const [id,ref] of traces[0][key])assert.equal(current.get(id),ref)
	}
	if(after.headStem.wrong){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		for(const item of after.headStem.wrongEx){
			const head=gt.byId.get(new Map(traces[1].heads).get(item.head)),stem=gt.byId.get(item.gtStem)
			let overlap=0
			for(let y=head.top;y<head.top+head.h;y++)for(let x=head.left;x<head.left+head.w;x++){
				if(maskAt(head,x,y)&&maskAt(stem,x,y))overlap++
			}
			conflicts.push({page,head:head.id,stem:stem.id,overlap,explicitStems:head.out.filter(i=>gt.byId.get(i)?.cls==='stem')})
		}
	}
	for(const k of ['bars','stems','beams','stemBeam','dots','flags','ledgers'])assert.deepEqual(before[k],after[k])
	const additional=after.headStem.foundIds.filter(i=>!before.headStem.foundIds.includes(i))
	assert.equal(additional.length,proofs.length)
	assert.equal(after.headStem.recalled,before.headStem.recalled+proofs.length)
	assert.equal(after.headStem.wrong,before.headStem.wrong)
	assert.equal(after.heads.tpMain,before.heads.tpMain+proofs.length)
	assert.equal(after.heads.tpSmall,before.heads.tpSmall)
	assert(after.heads.fn.every(n=>before.heads.fn.some(t=>t.id===n.id)))
	assert(after.heads.fp.every(n=>before.heads.fp.some(t=>t.id===n.id)))
	if(proofs.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		for(const p of proofs){
			const match=additional.filter(key=>maskAt(gt.byId.get(Number(key.split(':')[0])),Math.round(p.x),Math.round(p.y)))
			assert.equal(match.length,1)
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			}
			apply(a,p)
			const r=a.relations,s=r.stems.find(t=>t.id===p.stem)
			for(const id of s.heads){
				assert(r.heads.find(h=>h.id===id).stems.includes(s.id))
				assert.equal(r.links.headStem.filter(l=>l.stemId===s.id&&l.headId===id).length,1)
			}
			found.push({page,link:match[0],append:p.append})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
console.log({totals,found,conflicts})
