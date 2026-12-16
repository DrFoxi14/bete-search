'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {spans}=require('./pen-span')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',counts=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-turn','pen-span'].map((name,i)=>{
		const dir=root+'integral-'+name,t={},e=evalPage(page,dir,t)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,falseHeads:e.heads.fp.length,stems:e.stems.found,
			falseStems:e.stems.fp.length,beams:e.beams.found,falseBeams:e.beams.fp.length,
			links:e.stemBeam.recalled,wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}))
			counts[i][k]=(counts[i][k]||0)+v
		return {input,e,t}
	})
	const r=b.input.relations
	const signals=r.signals.filter(t=>t.source==='pen-span')
	if(!signals.length)assert.deepEqual(a.input,b.input)
	else{
		assert.deepEqual(a.input.res,b.input.res)
		assert.deepEqual(a.input.relations.staves,r.staves)
		assert.deepEqual(a.input.relations.stems,r.stems)
		assert.deepEqual(a.input.relations.heads,r.heads)
		const im=decodeGray('data/muscima-pp/images/'+page+'.png')
		const m=JSON.parse(fs.readFileSync(root+'pen-junction/'+page+'.json','utf8'))
		const reversed={notes:m.notes,pairs:m.pairs.map(p=>({notes:[...p.notes].reverse(),edges:[...p.edges].reverse()})).reverse()}
		assert.deepEqual(spans(a.input,m,im),signals.map(s=>s.proof))
		assert.deepEqual(spans(a.input,reversed,im),signals.map(s=>s.proof))
		for(const s of signals){
			for(const id of s.proof.edges){
				const copy={...im,v:im.v.slice()}
				for(const [x,y] of a.input.res.graph.edges[id].points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!spans(a.input,m,copy).some(p=>p.beam===s.proof.beam))
			}
			assert.deepEqual(a.input.relations.beams.find(t=>t.id===s.proof.beam),s.prior)
			changes.push({page,proof:s.proof})
		}
	}
	for(const k of ['heads','stems','headStem','flags','bars','ledgers','dots'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['beams','stemBeam'])for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	for(const [id,refs] of a.t.beams)for(const ref of refs)assert(new Map(b.t.beams).get(id)?.includes(ref))
	for(const f of b.e.beams.fp)assert(a.e.beams.fp.some(q=>q.id===f.id))
	assert(b.e.stemBeam.wrong<=a.e.stemBeam.wrong)
	assert(b.e.stemBeam.unverifiable<=a.e.stemBeam.unverifiable)
	for(const suffix of ['.evidence','.retired','.voices']){
		const read=name=>JSON.parse(fs.readFileSync(root+'score-'+name+'/'+page+suffix+'.json','utf8'))
		assert.deepEqual(read('pen-turn'),read('pen-span'))
	}
}
console.table(counts)
fs.writeFileSync(root+'integral-pen-span/audit.json',JSON.stringify({counts,changes},null,'\t'))
