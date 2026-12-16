'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {index}=require('./cross-index')
const {projection}=require('./rhythm-graph')
const {carriers,gap}=require('./pen-bridge')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-incidence','pen-bridge'].map((name,i)=>{
		const dir=root+'integral-'+name
		const e=evalPage(page,dir,{})
		const counts={beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e}
	})
	const r=b.data.relations,old=a.data.relations
	const added=r.signals.slice(old.signals.length)
	if(!added.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	for(const k of ['heads','stems','bars','headStem','flags','ledgers'])assert.deepEqual(a.e[k],b.e[k],k)
	for(const k of ['beams','stemBeam']){
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	}
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	assert.equal(b.e.beams.found-a.e.beams.found,added.length)
	assert.equal(b.e.stemBeam.recalled-a.e.stemBeam.recalled,added.reduce((n,t)=>n+t.stems.length,0))
	assert.equal(a.e.stemBeam.wrong,b.e.stemBeam.wrong)
	assert.equal(a.e.stemBeam.unverifiable,b.e.stemBeam.unverifiable)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ctx=index(a.data)
	const model=read('score-pen-bridge/'+page+'.fill')
	const prior=read('score-pen-incidence/'+page+'.evidence'),events=read('score-pen-bridge/'+page+'.evidence')
	for(const t of prior){
		const now=events.find(u=>u.stem===t.stem)
		for(const q of t.options)assert(now.options.some(o=>o.count===q.count&&o.flag===q.flag&&o.d===q.d&&o.hollow===q.hollow))
	}
	const {groups}=projection(old,r)
	for(const {proof:p,source} of added){
		assert.equal(source,'pen-bridge')
		const group=groups.find(g=>g.members.includes(p.stems[0]))
		assert(group.issues.includes('grindă-ambiguă')&&!group.events.length)
		const blank={...im,v:im.v.slice()}
		for(const [x,y] of ctx.raw.get(p.line).points)blank.v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!carriers(ctx,blank).some(t=>t.line===p.line))
		for(const [i,id] of p.stems.entries()){
			const s=r.stems.find(s=>s.id===id)
			const l=r.links.beamStem.find(l=>l.stemId===id)
			assert(l.hypothesis&&l.contact===(p.holes[i]?'detached':'joint'))
			assert.deepEqual(gap(s.freePoint,p.ends[i],im),p.holes[i])
			assert(model.open.some(o=>o.reason==='open-bridge'&&o.ref===id))
			assert(s.heads.every(j=>r.heads.find(h=>h.id===j).duration===null))
			if(p.holes[i]){
				const v=ctx.g.nodes[p.nodes[i]]
				v.degree++
				assert(!carriers(ctx,im).some(t=>t.line===p.line))
				v.degree--
			}
		}
		changes.push({page,proof:p,issues:group.issues})
	}
	for(const l of a.data.res.lines)l.points.reverse()
	assert.deepEqual(carriers(ctx,im),added.map(t=>t.proof))
}
console.table(totals)
fs.writeFileSync(root+'integral-pen-bridge/audit.json',JSON.stringify({totals,changes},null,'\t'))
