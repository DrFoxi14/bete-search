'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {gaps}=require('./pen-overhang')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const summary=[]
assert.equal(pages.length,15)
for(const page of pages){
	const a=read('integral-pen-crossing/'+page),b=read('integral-pen-overhang/'+page)
	const contacts=b.relations.openBeamContacts||[]
	delete b.relations.openBeamContacts
	if(contacts.length&&a.brain){
		assert(!b.brain)
		assert.deepEqual(a.brain,b.priorBrain)
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	const scores=(stage,suffix='')=>read('score-pen-'+stage+'/'+page+suffix)
	for(const suffix of ['','.retired','.voices'])assert.deepEqual(scores('crossing',suffix),scores('overhang',suffix))
	const old=scores('crossing','.evidence'),now=scores('overhang','.evidence')
	assert.equal(now.length,old.length)
	if(!contacts.length){
		assert.deepEqual(now,old)
		continue
	}
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	assert.deepEqual(gaps(a,im),contacts)
	const model=scores('overhang','.fill')
	for(const p of contacts){
		const edge=a.res.graph.edges[p.arm]
		const copy={...im,v:im.v.slice()}
		for(const [x,y] of edge.points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!gaps(a,copy).some(q=>q.arm===p.arm))
		const beam=model.vars.find(t=>t.kind==='beam'&&t.ref===p.beam)
		for(const t of p.contacts){
			assert(t.paper.length&&t.paper.every(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)]))
			const row=model.rows.find(r=>r.kind==='incidence'&&r.stem===t.stem)
			const [event,carrier]=row.terms
			assert.equal(row.terms.length,2)
			assert.equal(model.vars[carrier.id],beam)
			for(const [i,opt] of beam.choices.entries()){
				const linked=opt.acrossPaper?.includes(t.stem)||false
				if(linked)assert(opt.take)
				for(const [j,q] of model.vars[event.id].choices.entries()){
					const possible=BigInt(event.values[j])+BigInt(carrier.values[i])===0n
					assert.equal(possible,linked===Boolean(q.count))
				}
			}
			const u=now.find(q=>q.stem===t.stem)
			assert.equal(u.duration,null)
			assert(u.options.some(o=>o.count===1&&o.acrossPaper===p.beam&&o.unlinked===1&&!o.closedSupport))
			summary.push({page,stem:t.stem,beam:p.beam})
		}
	}
	for(const t of old){
		const u=now.find(q=>q.stem===t.stem)
		assert.deepEqual({...u,options:u.options.filter(q=>q.acrossPaper===undefined)},t)
	}
}
const [prior,current]=['crossing','overhang'].map(stage=>read('score-pen-'+stage+'/evidence-audit'))
assert.equal(current.stats.excluded,0)
for(const t of current.absent)assert(prior.absent.some(q=>q.page===t.page&&q.stem===t.stem))
const recovered=prior.absent.filter(t=>!current.absent.some(q=>q.page===t.page&&q.stem===t.stem))
assert(recovered.every(t=>summary.some(q=>q.page===t.page&&q.stem===t.stem)))
console.log({optional:summary.length,newlyAvailable:recovered.length})
fs.writeFileSync(root+'integral-pen-overhang/audit.json',JSON.stringify({summary,recovered},null,'\t'))
