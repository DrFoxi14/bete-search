'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {projection}=require('./rhythm-graph')
const corner=process.argv.includes('--pen-chord-corner')
const stages=corner?['pen-island','pen-chord-corner']:['pen-overhang','pen-shared-tip']
const {candidates}=corner?require('./pen-chord-corner'):require('./pen-shared-tip')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const {voices}=require('./score-voice-identity')
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const counts={stems:e.stems.found,falseStems:e.stems.fp.length,beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e,trace}
	})
	assert.deepEqual(...stages.map(stage=>voices(stage,page)))
	const r=b.data.relations,old=a.data.relations
	const added=r.signals.slice(old.signals.length)
	if(!added.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	for(const k of ['heads','bars','headStem','flags','ledgers','dots'])assert.deepEqual(a.e[k],b.e[k],k)
	assert.deepEqual(a.trace.stems,b.trace.stems)
	assert.deepEqual(a.e.stems.fp,b.e.stems.fp)
	for(const id of a.trace.stemIds)assert(b.trace.stemIds.includes(id))
	if(!corner)assert.deepEqual(a.e.stems,b.e.stems)
	for(const k of ['beams','stemBeam']){
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	}
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	assert.equal(b.e.beams.found-a.e.beams.found,added.length)
	assert.equal(b.e.stemBeam.recalled-a.e.stemBeam.recalled,added.reduce((n,t)=>n+t.stems.length,0))
	assert.equal(a.e.stemBeam.wrong,b.e.stemBeam.wrong)
	assert.equal(a.e.stemBeam.unverifiable,b.e.stemBeam.unverifiable)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),g=a.data.res.graph
	const [prior,events]=stages.map(stage=>read('score-'+stage+'/'+page+'.evidence'))
	assert.equal(prior.length,events.length)
	for(const t of prior){
		const now=events.find(q=>q.stem===t.stem)
		if(!added.some(q=>q.stems.includes(t.stem)))assert.deepEqual(now,t)
		else{
			assert.equal(now.duration,null)
			assert(now.options.some(q=>q.count===1))
			for(const o of t.options)assert(now.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
		}
	}
	const {groups}=projection(old,r)
	for(const {proof:p,source,beam} of added){
		assert.equal(source,stages[1])
		const group=groups.find(q=>q.members.includes(p.stems[0]))
		assert(group.issues.includes('grindă-ambiguă')&&!group.events.length)
		const mass=g.masses.find(q=>q.id===p.mass)
		const present=q=>corner?q.beam===p.beam:q.line===p.line
		const pathIds=corner?[p.joint,...p.bridge,...p.shaft,...p.path]:[...p.edges,...p.arms,...p.shafts]
		for(const id of pathIds){
			const copy={...im,v:im.v.slice()}
			for(const [x,y] of g.edges[id].points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.data,copy).some(present))
		}
		if(corner){
			const pivot=g.nodes[p.pivot],through=pivot.through
			pivot.through=through.filter(pair=>!pair.includes(p.bridge[0]))
			assert(!candidates(a.data,im).some(present))
			pivot.through=through
			const id=new Map(b.trace.stems).get(p.stems[1])
			assert(b.trace.stemIds.includes(id))
			const copy={...im,v:im.v.slice()}
			for(const [y,l,z] of g.masses.find(t=>t.id===p.top).runs)for(let x=l;x<=z;x++)copy.v[y*im.width+x]=0
			assert(!candidates(a.data,copy).some(present))
		}else for(const path of mass.through.filter(path=>path.some(i=>[...p.edges,...p.arms].includes(i)))){
			const before=mass.through
			mass.through=before.filter(t=>t!==path)
			assert(!candidates(a.data,im).some(present))
			mass.through=before
		}
		const copy={...im,v:im.v.slice()}
		for(const [y,l,z] of mass.runs)for(let x=l;x<=z;x++)copy.v[y*im.width+x]=0
		assert(!candidates(a.data,copy).some(present))
		for(const id of p.stems){
			const s=r.stems.find(s=>s.id===id)
			assert(r.links.beamStem.some(t=>t.stemId===id&&t.beamId===beam&&t.hypothesis))
			assert(s.heads.every(j=>r.heads.find(h=>h.id===j).duration===null))
		}
		changes.push({page,proof:p,issues:group.issues})
	}
	for(const l of a.data.res.lines)l.points.reverse()
	assert.deepEqual(candidates(a.data,im),added.map(t=>t.proof))
}
const [prior,current]=stages.map(d=>read('score-'+d+'/evidence-audit'))
assert.equal(current.stats.excluded,0)
for(const t of current.absent)assert(prior.absent.some(q=>q.page===t.page&&q.stem===t.stem))
console.table(totals)
fs.writeFileSync(root+'integral-'+stages[1]+'/audit.json',JSON.stringify({totals,changes},null,'\t'))
