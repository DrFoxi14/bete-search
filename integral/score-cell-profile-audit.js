'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {profile}=require('./page-cell-profile')
const {project}=require('./score-cell-profile')
const {decode,rim}=require('./ink-paper-circuits')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',src=root+'integral-opposed-tails',dest=root+'integral-cell-profile'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const names={diez:'accidentalSharp',becar:'accidentalNatural',bemol:'accidentalFlat'}
const totals={pages:0,claims:0,cuts:0,faces:0,hidden:0,recovered:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations),trial=previous.cellProfile
	assert.deepEqual(profile(base,previous.paperCircuits,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),r=overlay.relations
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').project(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	totals.pages++
	const links=base.relations.links.accidentalHead
	assert.deepEqual(r.links.accidentalHead.slice(0,links.length),links)
	assert.deepEqual(r.symbols.slice(0,base.relations.symbols.length),base.relations.symbols)
	const {paperCircuits}=previous
	for(const symbol of new Set(trial.refs.map(t=>t.symbol))){
		totals.hidden++
		const link=links.find(t=>t.symbol===symbol)
		const test=profile(base,paperCircuits,im,new Set([symbol]))
		const match=test.claims.find(t=>t.head===link.head)
		if(match){
			assert(!match.sources.includes(symbol))
			assert.equal(match.kind,r.symbols.find(s=>s.id===symbol).kind)
			totals.recovered++
		}
	}
	if(!trial.claims.length)continue
	const trace={}
	const before=evalPage(page,src,trace),after=evalPage(page,dest,{})
	assert.deepEqual(after,before)
	for(const m of models){
		const run=a=>resolve(a,m.allowUnlinked,m.reviewFill)
		assert.deepEqual(run(overlay),run(base))
	}
	const g=base.res.graph,gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental')),seen=new Set()
	const owners=new Map(trace.heads)
	for(const q of trial.claims){
		totals.claims++
		const link=r.links.accidentalHead.find(t=>t.head===q.head)
		const sign=r.symbols.find(t=>t.id===link.symbol)
		assert(link.hypothesis&&sign.sharedInk&&sign.proof===q)
		const pts=q.edges.flatMap(i=>g.edges[i].points)
		const hits=marks.filter(n=>pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
		assert.equal(hits.length,1)
		const [n]=hits,h=gt.byId.get(owners.get(q.head))
		assert.equal(n.cls,names[q.kind])
		assert(h.out.includes(n.id)&&n.in.includes(h.id)&&!seen.has(n.id))
		seen.add(n.id)
		const copy={...im,v:im.v.slice()}
		for(const id of q.faces){
			totals.faces++
			const loop=paperCircuits[id].loops.find(t=>t.outer)
			const keys=rim(decode(loop,im.width),im.width)
			assert(keys.every(k=>maskAt(n,k%im.width,Math.floor(k/im.width))))
			for(const k of new Set([keys[0],keys.at(-1),keys[Math.floor(keys.length/2)]])){
				copy.v[k]=0
				const altered=profile(base,paperCircuits,copy)
				assert(!altered.claims.some(t=>t.faces.includes(id)))
				copy.v[k]=im.v[k]
				totals.cuts++
			}
		}
		console.log(page,n.id,h.id,q.sources.length)
	}
}
assert.equal(totals.claims,13)
console.log(totals)
