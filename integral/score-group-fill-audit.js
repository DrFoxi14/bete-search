'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./score-group-fill')
const stages=require('./pen-flag-stages').pair('pen-group-fill')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={before:0,after:0,changes:0,stems:0,paths:0,verified:0,verifiedHeads:0}
const {connected,status}=require('./group-audit')
const structures={total:0,complete:0}
const incomplete=[]
const ambiguous=h=>h.alternatives?.some(a=>a.fill)
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const g=a.res.graph,old=a.relations,r=b.relations
	for(const useInkPaths of [true,false]){
		const traces=[{},{}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		for(const k of ['stems','headStem','beams','bars','flags','dots','ledgers','stemBeam'])assert.deepEqual(before[k],after[k])
		for(const k of ['heads','stems'])assert.deepEqual(new Map(traces[0][k]),new Map(traces[1][k]))
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems)
		if(!useInkPaths){
			const refs=connected(byId,nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(h=>({head:h.id})))
			for(const c of refs){
				const prior=status(c,old,{trace:traces[0],e:before})
				const current=status(c,r,{trace:traces[1],e:after})
				assert.equal(current.complete,prior.complete)
				structures.total++
				if(current.complete)structures.complete++
			}
		}
		if(useInkPaths){
			counts.before+=before.heads.fillConf.noteheadFull?.['plin|gol']||0
			counts.after+=after.heads.fillConf.noteheadFull?.['plin|gol']||0
		}
		for(const p of proofs){
			for(const id of p.heads){
				const n=byId.get(H.get(id))
				assert.equal(n.cls,'noteheadFull')
				assert(n.out.includes(S.get(p.stem)))
				assert(ambiguous(old.heads.find(h=>h.id===id)))
				const head=r.heads.find(h=>h.id===id)
				assert(!ambiguous(head)&&head.hollow===false&&head.duration===null)
				assert.equal(r.links.headStem.find(t=>t.headId===id).hollow,false)
			}
			if(!useInkPaths)continue
			counts.stems++
			counts.changes+=p.heads.length
			let verified=false
			for(const q of p.proofs){
				counts.paths++
				assert.equal(q.witnesses.length,4)
				const owners=[q.stem,q.peer].flatMap(i=>r.stems.find(s=>s.id===i).heads.map(h=>({n:byId.get(H.get(h)),stem:S.get(i)})))
				const labels=owners.map(t=>t.n?.out.filter(i=>byId.get(i).cls==='beam')||[])
				const common=labels[0].filter(i=>labels.every(t=>t.includes(i)))
				const physical=common.some(i=>q.bridge.every(k=>g.edges[k].points.some(([x,y])=>maskAt(byId.get(i),Math.round(x),Math.round(y)))))
				const linked=owners.every(t=>t.n?.out.includes(t.stem))
				if(physical&&linked){
					counts.verified++
					verified=true
				}else incomplete.push({page,stem:q.stem,peer:q.peer,beam:q.beam,linked,common,physical})
			}
			if(verified)counts.verifiedHeads+=p.heads.length
		}
	}
	const [prior,now]=scores(page+'.evidence')
	for(const t of prior){
		const after=now.find(z=>z.stem===t.stem)
		assert(after)
		for(const opt of t.options)assert(after.options.some(q=>['count','d','flag','hollow','reading','unlinked'].every(k=>q[k]===opt[k])))
	}
	for(const p of proofs)apply(a,p)
	if(proofs.length&&a.brain){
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
assert.equal(counts.before-counts.after,counts.changes)
console.log(structures,counts,incomplete)
fs.writeFileSync(root+'score-pen-group-fill/group-fill-audit.json',JSON.stringify({structures,counts,incomplete}))
