'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates}=require('./pen-island')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const summary=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-flag-run','pen-island'].map(stage=>read('integral-'+stage+'/'+page))
	const scores=(stage,suffix)=>read('score-'+stage+'/'+page+suffix)
	for(const suffix of ['','.voices','.retired'])assert.deepEqual(scores('pen-flag-run',suffix),scores('pen-island',suffix))
	const old=scores('pen-flag-run','.evidence'),now=scores('pen-island','.evidence')
	assert.equal(old.length,now.length)
	for(const t of now)assert.deepEqual({...t,options:t.options.filter(q=>q.detachedRun===undefined)},old.find(q=>q.stem===t.stem))
	const r=b.relations,proofs=r.detachedRuns
	if(!proofs){
		assert.deepEqual(a,b)
		continue
	}
	const trace={},before=evalPage(page,root+'integral-pen-flag-run',{}),after=evalPage(page,root+'integral-pen-island',trace)
	for(const k of ['heads','stems','bars','headStem','flags','ledgers','dots','beams','stemBeam'])assert.deepEqual(before[k],after[k])
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),g=a.res.graph
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	assert.deepEqual(candidates(a,im),proofs)
	const model=scores('pen-island','.fill')
	for(const [i,p] of proofs.entries()){
		const owners=[]
		for(const id of p.stems){
			const event=now.find(q=>q.stem===id)
			assert(event.options.some(o=>o.count===1&&o.detachedRun===i&&o.unlinked===1&&!o.closedSupport))
			assert.equal(event.duration,null)
			for(const h of event.heads){
				assert.equal(r.heads.find(q=>q.id===h).duration,null)
				const n=byId.get(heads.get(h))
				assert(n.out.includes(stems.get(id)))
				owners.push(n)
			}
		}
		const refs=owners[0].out.filter(id=>byId.get(id).cls==='beam'&&owners.every(n=>n.out.includes(id)))
		assert.equal(refs.length,1)
		const points=p.edges.flatMap(k=>g.edges[k].points)
		const hits=points.filter(([x,y])=>maskAt(byId.get(refs[0]),Math.round(x),Math.round(y))).length
		assert.equal(hits,points.length)
		const beam=model.vars.findIndex(v=>v.ref==='detached/'+i&&v.kind==='beam')
		const component=model.components.find(c=>c.ids.includes(beam))
		const ids=p.stems.map(k=>model.vars.findIndex(v=>v.kind==='stem'&&v.ref===k))
		assert(component.witnesses.some(w=>ids.every(id=>{
			const q=model.vars[id].choices[w[component.ids.indexOf(id)]]
			return q.count===1&&!q.flag&&!q.hollow&&!q.d
		})))
		for(const t of p.contacts)assert(t.paper.length&&t.paper.every(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)]))
		for(const id of [...p.edges,...p.rail,...p.contacts.flatMap(q=>q.shaft)]){
			const copy={...im,v:im.v.slice()}
			for(const [x,y] of g.edges[id].points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,copy).some(q=>q.edges.includes(p.edges[0])))
		}
		const [dx,dy]=r.frame.d
		const U=p.ends.map(i=>g.nodes[i].x*dx+g.nodes[i].y*dy).reduce((x,y)=>x+y)/2
		a.relations.barlines.push({U,staves:[p.staff]})
		assert(!candidates(a,im).some(q=>q.edges.includes(p.edges[0])))
		a.relations.barlines.pop()
		summary.push({page,ref:refs[0],hits,total:points.length,p})
	}
	const changes=r.signals.splice(a.relations.signals.length)
	assert.equal(changes.length,proofs.length)
	for(const t of changes)for(const h of t.prior)r.heads[r.heads.findIndex(q=>q.id===h.id)]=h
	delete r.detachedRuns
	if(a.brain){
		assert(!b.brain)
		b.brain=b.priorBrain
		delete b.priorBrain
	}
	assert.deepEqual(a,b)
	for(const e of g.edges){
		const v=e.a
		e.a=e.b
		e.b=v
		e.points.reverse()
	}
	a.relations.stems.reverse()
	assert.deepEqual(candidates(a,im),proofs)
}
const [prior,current]=['flag-run','island'].map(d=>read('score-pen-'+d+'/evidence-audit'))
assert.equal(current.stats.excluded,0)
for(const t of current.absent)assert(prior.absent.some(q=>q.page===t.page&&q.stem===t.stem))
console.log({groups:summary.length,newlyAvailable:current.stats.available-prior.stats.available})
fs.writeFileSync(root+'integral-pen-island/audit.json',JSON.stringify(summary,null,'\t'))
