'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {detachedEdge}=require('./node-ink')
const {stages,name}=require('./beam-stages').select('repeat-pairs')
const root='data/int-results/'
const [a,b]=stages.map(s=>require('../'+root+'dot-ownership-'+s+'.json'))
const [before,after]=stages.map(s=>require('../'+root+'dot-ink-'+s+'.json'))
assert.deepEqual(a.miss,b.miss)
assert.deepEqual(a.hits,b.hits)
const report=[],collective=[],sum={unpaired:0,outer:0,joinedPairs:0,dots:0,gt:0,bars:0,groups:0,retired:0,pixels:0,hits:0}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const r=next.input.relations,{graph:g,lines}=next.input.res
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const seen=new Set(),removed=[],barHits=new Map(),claimed=new Set()
	sum.gt+=nodes.filter(n=>n.cls==='repeatDot').length
	function unique(points,kind){
		const candidates=[]
		for(const n of nodes.filter(n=>[kind].flat().includes(n.cls))){
			const hits=points.filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
			if(hits)candidates.push({id:n.id,hits,total:points.length})
		}
		assert.equal(candidates.length,1)
		const [hit]=candidates
		assert(!seen.has(hit.id))
		seen.add(hit.id)
		return hit
	}
	while(r.signals.length>old.input.relations.signals.length){
		const t=r.signals.pop()
		assert.equal(t.kind,'perechi-de-repetiție')
		const dots=t.items.map(m=>{
			const mass=m.kind==='masă'?g.masses[m.id]:detachedEdge(g,g.edges.find(e=>e.id===m.edge),im)
			const points=mass.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,j)=>[l+j,y]))
			const hit=unique(points,'repeatDot')
			if(m.unpaired){
				assert(t.proof.boundary.incomplete.some(q=>q.mass===m.id))
				assert.equal(hit.hits,hit.total)
				hit.unpaired=true
				sum.unpaired++
			}
			sum.hits+=hit.hits
			sum.pixels+=hit.total
			return hit
		})
		const bars=t.proof.bars.map(i=>{
			const bar=r.barlines.find(q=>q.id===i)
			if(barHits.has(bar.lineId))return barHits.get(bar.lineId)
			const match=unique(lines.find(l=>l.id===bar.lineId).points.map(p=>p.map(Math.round)),'barline')
			barHits.set(bar.lineId,match)
			return match
		})
		assert.equal(bars[0].id===bars[1].id,t.proof.shared)
		const anchor=bars[t.proof.side==='before'?0:1]
		const targets=[...dots,anchor].map(t=>t.id)
		const outer=t.proof.boundary.outer
		if(outer!=null){
			assert(t.proof.shared&&!barHits.has(outer))
			const points=lines.find(l=>l.id===outer).points.map(p=>p.map(Math.round))
			const hit=unique(points,['barline','barlineHeavy'])
			assert.equal(hit.hits,hit.total)
			barHits.set(outer,hit)
			targets.push(hit.id)
			if(t.proof.side==='before')bars.push(hit)
			else bars.unshift(hit)
			sum.outer++
		}
		const groups=nodes.filter(n=>n.cls==='repeat'&&targets.every(i=>n.out.includes(i)&&byId.get(i).in.includes(n.id)))
		assert.equal(groups.length,1)
		for(const j of t.proof.joined){
			const anchor=barHits.get(r.barlines.find(b=>b.id===j.bar).lineId)
			const tips=j.tips.map(i=>unique(g.nodes[i].pixels,'repeatDot'))
			const ids=[anchor.id,...tips.map(t=>t.id)]
			const linked=nodes.filter(n=>n.cls==='repeat'&&ids.every(i=>n.out.includes(i)&&byId.get(i).in.includes(n.id)))
			assert.equal(linked.length,1)
			assert.notEqual(linked[0].id,groups[0].id)
			const points=j.edges.flatMap(i=>g.edges.find(e=>e.id===i).points.map(p=>p.map(Math.round)))
			const paths=points.map(([x,y])=>tips.filter(t=>{
				const n=byId.get(t.id)
				return n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]
			}).map(t=>t.id))
			assert(paths.every(ids=>ids.length))
			collective.push({page,group:linked[0].id,tips,paths,anchor:anchor.id})
			sum.joinedPairs++
		}
		for(const [i,prior] of t.before){
			const rec=before.report.find(q=>q.page===page&&q.index===i)
			assert(rec.items.every(q=>q.hits.some(h=>dots.some(d=>d.id===h.id))&&!q.hits.some(h=>h.cls==='augmentationDot')))
			r.signals[i]=prior
			removed.push(i)
		}
		report.push({page,group:groups[0].id,dots,bars:[...new Set(bars)],side:t.proof.side,shared:t.proof.shared})
		sum.dots+=dots.length
		for(const bar of bars)if(groups[0].out.includes(bar.id)){
			assert(byId.get(bar.id).in.includes(groups[0].id))
			claimed.add(bar.id)
		}
		sum.groups++
	}
	for(const bar of barHits.values())assert(claimed.has(bar.id))
	sum.bars+=barHits.size
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.trace,old.trace)
	assert.deepEqual(after.report.filter(t=>t.page===page),before.report.filter(t=>t.page===page&&!removed.includes(t.index)))
	const priorIndices=old.input.relations.signals.map((t,i)=>t.kind==='punct-ambiguu'?i:null).filter(i=>i!=null)
	const remaining=priorIndices.filter(i=>!removed.includes(i))
	for(const q of a.report.filter(t=>t.page===page)){
		const signals=q.signals.map(j=>remaining.indexOf(priorIndices[j]))
		assert(!signals.includes(-1))
		assert.deepEqual(b.report.find(t=>t.page===page&&t.id===q.id),{...q,signals})
	}
	const d=old.e.dots,e=next.e.dots,n=removed.length
	assert.deepEqual(e,{...d,hyp:d.hyp-n,fp:d.fp-n,fpSrc:e.fpSrc})
	assert.deepEqual(next.e,{...old.e,dots:e})
	sum.retired+=n
}
assert(sum.groups&&sum.dots)
assert.equal(before.counts.noDotMask-after.counts.noDotMask,sum.retired)
fs.writeFileSync(root+name+'.json',JSON.stringify({sum,report,collective},null,2))
console.log(sum,b.totals)
