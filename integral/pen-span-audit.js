'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const crossing=process.argv.includes('--pen-crossing')
const [before,after]=crossing?['pen-span','pen-crossing']:['pen-turn','pen-span']
const detect=crossing?require('./pen-crossing').candidates:require('./pen-span').spans
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',counts=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=[before,after].map((name,i)=>{
		const dir=root+'integral-'+name,t={},e=evalPage(page,dir,t)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,falseHeads:e.heads.fp.length,stems:e.stems.found,
			falseStems:e.stems.fp.length,beams:e.beams.found,falseBeams:e.beams.fp.length,
			links:e.stemBeam.recalled,wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}))
			counts[i][k]=(counts[i][k]||0)+v
		return {input,e,t}
	})
	const r=b.input.relations
	const signals=r.signals.filter(t=>t.source===after)
	if(!signals.length)assert.deepEqual(a.input,b.input)
	else{
		assert.deepEqual(a.input.res,b.input.res)
		assert.deepEqual(a.input.relations.staves,r.staves)
		const replaced=new Map(signals.map(s=>[s.proof.extra,s.prior.stem]))
		assert.deepEqual(a.input.relations.stems,r.stems.map(t=>replaced.get(t.id)||t))
		assert.deepEqual(a.input.relations.heads,r.heads.map(t=>signals.flatMap(s=>s.prior.heads||[]).find(h=>h.id===t.id)||t))
		const im=decodeGray('data/muscima-pp/images/'+page+'.png')
		const m=JSON.parse(fs.readFileSync(root+'pen-junction/'+page+'.json','utf8'))
		const reversed={notes:m.notes,pairs:m.pairs.map(p=>({notes:[...p.notes].reverse(),edges:[...p.edges].reverse()})).reverse()}
		assert.deepEqual(detect(a.input,m,im),signals.map(s=>s.proof))
		assert.deepEqual(detect(a.input,reversed,im),signals.map(s=>s.proof))
		for(const s of signals){
			const p=s.proof
			const beam=r.beams.find(t=>t.id===p.beam),g=b.input.res.graph
			const parity=new Set()
			for(const k of beam.edges)for(const v of [g.edges[k].a,g.edges[k].b]){
				if(parity.has(v))parity.delete(v)
				else parity.add(v)
			}
			assert.equal(parity.size,2)
			assert.deepEqual([...parity].map(v=>[g.nodes[v].x,g.nodes[v].y]).sort(),
				[[beam.x1,beam.y1],[beam.x2,beam.y2]].sort())
			assert(!beam.strokes)
			if(crossing){
				for(const pair of [p.shaft,p.across]){
					const input=structuredClone(a.input)
					const node=input.res.graph.nodes[p.crossing]
					node.through=node.through.filter(q=>!q.includes(pair[0]))
					assert(!detect(input,m,im).some(t=>t.beam===p.beam))
				}
				assert(!r.links.beamStem.some(t=>t.beamId===p.beam&&t.stemId===p.extra))
				assert(!r.beamGroups.some(q=>q.includes(p.extra)))
				assert(!r.beams.some(t=>t.stems.includes(p.extra)))
				assert(r.heads.filter(h=>h.stems.includes(p.extra)).every(h=>h.duration===null))
			}
			for(const id of crossing?[p.edge,p.end,...p.across,...p.shaft]:p.edges){
				const copy={...im,v:im.v.slice()}
				for(const [x,y] of a.input.res.graph.edges[id].points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!detect(a.input,m,copy).some(p=>p.beam===s.proof.beam))
			}
			assert.deepEqual(a.input.relations.beams.find(t=>t.id===s.proof.beam),crossing?s.prior.beam:s.prior)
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
		const prev=read(before),next=read(after)
		if(crossing&&signals.length&&suffix==='.evidence'){
			assert.equal(prev.length,next.length)
			for(const t of prev){
				const u=next.find(q=>q.stem===t.stem)
				if(!signals.some(s=>s.proof.extra===t.stem))assert.deepEqual(u,t)
				else{
					assert.equal(u.duration,null)
					assert(u.options.some(o=>o.count===0))
					for(const opt of t.options)assert(u.options.some(o=>['count','d','flag','hollow'].every(k=>o[k]===opt[k])))
				}
			}
		}else assert.deepEqual(prev,next)
	}
}
console.table(counts)
fs.writeFileSync(root+'integral-'+after+'/audit.json',JSON.stringify({counts,changes},null,'\t'))
