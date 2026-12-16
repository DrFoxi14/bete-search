'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./score-beam-witness')
const stages=require('./pen-flag-stages').pair('pen-beam-witness')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={before:0,after:0,changes:0,paths:0,ablations:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	for(const [k,{relations:r}] of [['before',a],['after',b]]){
		counts[k]+=r.heads.filter(h=>h.hollow&&h.stems.length===1&&r.stems.some(s=>s.id===h.stems[0]&&s.beams.length&&s.headPoint)).length
	}
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const g=a.res.graph,old=a.relations,r=b.relations
	for(const useInkPaths of [true,false]){
		const traces=[{},{}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		for(const k of ['stems','headStem','beams','bars','flags','dots','ledgers','stemBeam'])assert.deepEqual(before[k],after[k])
		for(const k of ['heads','stems'])assert.deepEqual(new Map(traces[0][k]),new Map(traces[1][k]))
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems)
		for(const p of proofs)for(const id of p.heads){
			const n=byId.get(H.get(id))
			assert.equal(n.cls,'noteheadFull')
			assert(n.out.includes(S.get(p.stem)))
			assert(old.heads.find(h=>h.id===id).hollow)
			assert.equal(r.heads.find(h=>h.id===id).hollow,false)
			assert.equal(r.heads.find(h=>h.id===id).duration,null)
			assert.equal(r.links.headStem.find(t=>t.headId===id).hollow,false)
			if(!useInkPaths)continue
			counts.changes++
			for(const q of p.proofs){
				const peer=r.stems.find(s=>s.id===q.peer)
				const shared=n.out.filter(i=>byId.get(i).cls==='beam'&&peer.heads.every(k=>{
					const t=byId.get(H.get(k))
					return t?.out.includes(i)&&t.out.includes(S.get(peer.id))
				}))
				assert(shared.length)
				assert(shared.some(i=>q.bridge.every(k=>g.edges[k].points.some(([x,y])=>maskAt(byId.get(i),Math.round(x),Math.round(y))))))
				counts.paths++
			}
		}
	}
	const [prior,now]=scores(page+'.evidence')
	for(const t of prior){
		const after=now.find(z=>z.stem===t.stem)
		assert(after)
		for(const opt of t.options)assert(after.options.some(q=>['count','d','flag','hollow','reading','unlinked'].every(k=>q[k]===opt[k])))
	}
	for(const p of proofs){
		for(const q of p.proofs)for(const i of [...q.shaft,...q.bridge,...q.other]){
			const v=im.v.slice()
			for(const [x,y] of g.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			const next=candidates(a,{...im,v}).find(t=>t.stem===p.stem)
			assert(!next?.proofs.some(t=>t.beam===q.beam&&t.peer===q.peer))
			counts.ablations++
		}
	}
	for(const p of proofs)apply(a,p)
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	for(const k of ['local','parallel','uniform']){
		const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
		const prior=hits(old),now=hits(current)
		for(const id of prior)assert(now.has(id),id)
		console.log(prefix,k,[...now].filter(t=>!prior.has(t)))
	}
}
const [prior,current]=scores('evidence-audit')
assert.equal(current.stats.excluded,0)
for(const t of current.absent)assert(prior.absent.some(q=>q.page===t.page&&q.stem===t.stem))
assert.equal(counts.before-counts.after,counts.changes)
console.log(counts)
