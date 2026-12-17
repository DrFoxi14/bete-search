'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {referenceBoundary}=require('./score-reference-boundary')
const {duration}=require('./score-duration-reference')
const {forks}=require('./pen-row-forks')
const {project,readings}=require('./score-row-forks')
const root='data/int-results/',src=root+'integral-pen-row-contact',dest=root+'integral-row-forks'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,proposals:0,notes:0,rests:0,cuts:0}
const totals=[{},{}]
const large=9007199254740993n
assert.deepEqual(readings(large,[{kind:'note'}],[String(large*2n)]).map(t=>t.compatible),[false,true])
assert.equal(readings(1,[{kind:'rest'}],null)[0].compatible,null)
for(const page of pages){
	const base=root+'score-pen-row-contact/'+page
	const review=read(base+'.review'),trial=review.rowForks
	const input=read(src+'/'+page),r=input.relations,g=input.res.graph
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const model=review.separated?.model||read(base+'.systemBars').model
	assert(trial.conditional&&trial.unassigned&&!trial.reconstructed)
	const all=forks(input,im,[...model.sides,...model.blocked])
	assert.equal(all.length,trial.proposals.length)
	let projected=input
	for(const q of trial.proposals){
		assert(all.some(a=>a.staff===q.staff&&a.bars.join()===q.bars.join()))
		projected=project(projected,q)
		const solver=require('./score-system').resolve(projected,true,true)
		for(const s of projected.relations.stems.slice(-q.pairs[0].notes.length)){
			const v=solver.vars.find(t=>t.kind==='stem'&&t.ref===s.id)
			assert.deepEqual(new Set(v.retained.map(i=>String(v.choices[i].ticks))),new Set([String(solver.unit),String(2n*solver.unit)]))
		}
		const pair=q.pairs[0]
		const edges=pair.rows.concat(pair.notes.flatMap(t=>t.shaft.concat(t.rim)))
		for(const id of edges.concat(q.rests.flatMap(t=>t.edges))){
			const pts=g.edges[id].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const copy={...im,v:im.v.slice()}
			assert(copy.v[y*im.width+x])
			copy.v[y*im.width+x]=0
			const altered=forks(input,copy,[q])
			assert(!altered.some(a=>edges.includes(id)?a.pairs.length:a.rests.length))
			stats.cuts++
		}
	}
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(projected))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	for(const useInkPaths of [false,true]){
		const prior={},trace={}
		const old=evalPage(page,src,prior,{useInkPaths}),v=evalPage(page,dest,trace,{useInkPaths})
		for(const k of ['heads','stems','beams'])for(const [id,value] of prior[k])assert.deepEqual(trace[k].find(t=>t[0]===id)?.[1],value)
		for(const k of ['heads','stems','beams','bars','flags','dots','ledgers','headStem','stemBeam']){
			const a=old[k],b=v[k],delta=['heads','stems','headStem'].includes(k)?2*trial.proposals.length:0
			const found=t=>t.tpMain??t.found??t.recalled
			assert.equal(found(b)-found(a),delta)
			assert.deepEqual(b.fp,a.fp)
			assert.equal(b.wrong,a.wrong)
			assert.equal(b.unverifiable,a.unverifiable)
			const totalsForMode=totals[Number(useInkPaths)]
			totalsForMode[k]=(totalsForMode[k]||0)+found(b)
		}
		if(!trial.proposals.length)continue
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const U=n=>(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
		const separators=gt.nodes.filter(n=>n.cls==='measureSeparator')
		const marks=gt.nodes.filter(n=>/^(notehead|rest)/.test(n.cls))
		const boundaries=referenceBoundary({evaluation:v,separators,marks,gt,r,U})
		const unit=read(base+'.fill').unit
		for(const [i,q] of trial.proposals.entries()){
			const staff=v.clefTruth.find(t=>t.staff===q.staff&&t.strict)?.gt
			const notes=q.pairs[0].notes.map((n,j)=>{
				const h=projected.relations.heads[r.heads.length+2*i+j]
				const hit=gt.byId.get(new Map(trace.heads).get(h.id))
				assert.equal(hit.cls,'noteheadFull')
				assert(maskAt(hit,Math.round(h.x),Math.round(h.y)))
				assert(hit.out.includes(new Map(trace.stems).get(h.stems[0])))
				return hit
			})
			const rests=q.rests.map(t=>{
				const hits=marks.filter(n=>n.cls==='restQuarter'&&t.nodes.every(i=>maskAt(n,Math.round(g.nodes[i].x),Math.round(g.nodes[i].y))))
				assert.equal(hits.length,1)
				return hits[0]
			})
			const ordered=[...notes,...rests].sort((a,b)=>U(a)-U(b))
			assert(boundaries(q,{staff,ids:[ordered.map(n=>n.id)]}))
			const choices=q.options.filter(t=>t.compatible)
			assert.equal(choices.length,1)
			let time=0n
			for(const [j,e] of choices[0].events.entries()){
				const hit=(e.kind==='note'?notes:rests)[e.index]
				assert.equal(hit,ordered[j])
				assert.equal(e.onset,String(time))
				assert.equal(e.ticks,String(duration(gt,hit.id,unit)))
				time+=BigInt(e.ticks)
			}
			assert.equal(String(time),choices[0].total)
			if(!useInkPaths){
				stats.proposals++
				stats.notes+=notes.length
				stats.rests+=rests.length
			}
		}
	}
	stats.pages++
}
console.log(stats,totals)
assert.deepEqual(stats,{pages:15,proposals:1,notes:2,rests:1,cuts:19})
