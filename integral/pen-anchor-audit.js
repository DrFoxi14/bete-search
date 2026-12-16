'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {groups}=require('./pen-anchor-group')
const {anchors}=require('./pen-anchor')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-open','pen-anchor'].map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const counts={heads:e.heads.tpMain,falseHeads:e.heads.fp.length,headStem:e.headStem.recalled,beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e,trace}
	})
	const r=b.data.relations,old=a.data.relations
	const added=r.signals.slice(old.signals.length)
	const prior=read('score-pen-open/'+page+'.evidence'),events=read('score-pen-anchor/'+page+'.evidence')
	for(const t of prior){
		const now=events.find(u=>u.stem===t.stem)
		for(const q of t.options)assert(now.options.some(o=>o.count===q.count&&o.flag===q.flag&&o.d===q.d&&o.hollow===q.hollow))
	}
	if(!added.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	assert.deepEqual(a.trace.stems,b.trace.stems)
	for(const [id,gt] of a.trace.heads)assert.equal(new Map(b.trace.heads).get(id),gt)
	for(const k of ['bars','flags','ledgers'])assert.deepEqual(a.e[k],b.e[k],k)
	for(const k of ['heads','beams'])assert.deepEqual(a.e[k].fp,b.e[k].fp)
	for(const k of ['headStem','stemBeam','beams']){
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
		for(const key of ['wrong','unverifiable'])assert.equal(b.e[k][key],a.e[k][key])
	}
	const heads=added.filter(t=>t.source==='pen-anchor'),bridges=added.filter(t=>t.source==='pen-bridge')
	assert.equal(b.e.heads.tpMain-a.e.heads.tpMain,heads.length)
	assert.equal(b.e.headStem.recalled-a.e.headStem.recalled,heads.length)
	assert.equal(b.e.beams.found-a.e.beams.found,r.beams.length-old.beams.length)
	assert.equal(b.e.stemBeam.recalled-a.e.stemBeam.recalled,r.links.beamStem.length-old.links.beamStem.length)
	const model=read('score-pen-anchor/'+page+'.fill')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),m=read('pen-route/'+page)
	const blank=i=>{
		const v=im.v.slice()
		for(const [x,y] of a.data.res.graph.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
		return {...im,v}
	}
	assert.deepEqual(anchors(a.data,m,im),heads.map(t=>t.proof))
	for(const t of heads){
		const p=t.proof,h=r.heads.find(q=>q.id===t.heads[0])
		assert(h.hypothesis&&h.duration===null&&h.hollow==null)
		assert(model.open.some(o=>o.reason==='open-anchor'&&o.ref===p.stem))
		assert(!anchors(a.data,m,blank(p.edges[0])).some(q=>q.stem===p.stem))
		const group=bridges.find(q=>q.stems[0]===p.stem)?.proof
		assert.deepEqual(groups(a.data,p,im),group)
		if(group){
			for(const i of [...group.edges,group.branch.edge])assert(!groups(a.data,p,blank(i)))
			for(const id of group.stems){
				assert(model.open.some(o=>o.reason==='open-bridge'&&o.ref===id))
				for(const h of r.heads.filter(h=>h.stems.includes(id)))assert.equal(h.duration,null)
			}
			const links=r.links.beamStem.slice(old.links.beamStem.length)
			assert(links.every(l=>l.hypothesis))
			assert.equal(links.filter(l=>l.contact==='detached').length,group.contacts.length+1)
		}
		changes.push({page,p,group})
	}
	for(const e of a.data.res.graph.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	assert.deepEqual(anchors(a.data,m,im),heads.map(t=>t.proof))
	for(const {p,group} of changes.filter(t=>t.page===page)){
		const reverse=groups(a.data,p,im)
		assert.deepEqual(reverse?.edges,group?.edges)
		assert.deepEqual(reverse?.stems,group?.stems)
		assert.equal(reverse?.branch.edge,group?.branch.edge)
		assert.deepEqual(reverse?.contacts.map(t=>t.hole),group?.contacts.map(t=>t.hole))
		assert.deepEqual(reverse?.branch.contact.hole,group?.branch.contact.hole)
	}
}
const subset=(after,before)=>{
	for(const t of after)assert(before.some(q=>q.page===t.page&&q.stem===t.stem),JSON.stringify(t))
}
const old=read('score-pen-open/audit')
for(const [i,t] of read('score-pen-anchor/audit').entries())subset(t.errors,old[i].errors)
const a=read('score-pen-open/evidence-audit'),b=read('score-pen-anchor/evidence-audit')
assert.equal(b.stats.excluded,0)
subset(b.absent,a.absent)
console.table(totals)
fs.writeFileSync(root+'integral-pen-anchor/audit.json',JSON.stringify({totals,changes},null,'\t'))
