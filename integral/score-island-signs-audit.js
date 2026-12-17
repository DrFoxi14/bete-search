'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {pixels}=require('./gap-mass')
const {review,project}=require('./score-island-signs')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',src=root+'integral-sign-order',dest=root+'integral-island-signs'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,linked:0,restored:0,added:0,reused:0,headInk:0,full:0,solverChecks:0,via:{}}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const base=read(src+'/'+page),prior=JSON.stringify(base),trial=previous.islandSigns
	const {relations:r,res:{graph:g}}=base
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').project(input,previous,im))===JSON.stringify(overlay),true)
	assert.deepEqual(im.v,ink)
	const links=r.links.accidentalHead,added=overlay.relations.links.accidentalHead.slice(links.length)
	const news=overlay.relations.symbols.slice(r.symbols.length)
	const amended=r.symbols.map(s=>{
		const q=trial.claims.find(t=>t.reuse===s.id)
		if(!q)return s
		assert.equal(s.kind,'semn-nedecis')
		assert.deepEqual(new Set(s.edges),new Set(q.edges))
		assert.deepEqual(new Set(s.masses),new Set(q.masses))
		totals.reused++
		return {...s,kind:q.kind,hypothesis:true,islandProof:q}
	})
	assert.equal(news.length,trial.claims.filter(t=>t.reuse===undefined).length)
	assert.equal(added.length,trial.claims.length)
	assert.deepEqual(overlay,{...base,relations:{...r,symbols:amended.concat(news),links:{...r.links,accidentalHead:links.concat(added)}}})
	if(added.length)assert.throws(()=>project(overlay,trial))
	let j=0
	for(const [i,q] of trial.claims.entries()){
		const symbol=q.reuse??news[j++].id
		assert.deepEqual(added[i],{symbol,head:q.head,staff:q.staff,source:'island-signs',contact:'island',hypothesis:true,proof:q})
		if(q.reuse===undefined)assert.deepEqual(news[j-1],{id:symbol,staff:q.staff,kind:q.kind,source:'island-signs',edges:q.edges,masses:q.masses,strokes:[],hypothesis:true,proof:q})
		if(q.headInk!==undefined){
			totals.headInk++
			const without={...im,v:im.v.slice()}
			for(const [x,y] of pixels(g.masses[q.headInk]))without.v[y*im.width+x]=0
			assert(!review(base,without).claims.some(t=>t.head===q.head))
		}
	}
	const hidden={...r,symbols:r.symbols.filter(s=>!links.some(t=>t.symbol===s.id)),links:{...r.links,accidentalHead:[]}}
	const blind=review({...base,relations:hidden},im)
	const trace={},before=evalPage(page,src,trace),owners=new Map(trace.heads)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental'))
	for(const run of [trial,blind]){
		const used=new Set()
		for(const q of run.claims){
			const pts=q.edges.flatMap(i=>g.edges[i].points).concat(q.masses.flatMap(i=>pixels(g.masses[i])))
			const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
			const hits=marks.filter(n=>pts.some(p=>inside(n,p)))
			assert.equal(hits.length,1,page+'/'+q.head)
			const [n]=hits,h=gt.byId.get(owners.get(q.head))
			assert(!used.has(n.id))
			used.add(n.id)
			assert.equal(n.cls,{diez:'accidentalSharp',becar:'accidentalNatural',bemol:'accidentalFlat'}[q.kind])
			assert(h?.cls.startsWith('notehead')&&h.out.includes(n.id)&&n.in.includes(h.id))
			if(run===blind){
				if(links.some(t=>t.head===q.head))totals.restored++
				continue
			}
			totals.added++
			totals.via[q.via]=(totals.via[q.via]||0)+1
			// Compare every pixel reached from the seed, not just skeleton samples.
			const flood=new Set([q.seed]),cut={...im,v:im.v.slice()}
			for(const k of flood){
				const x=k%im.width,y=Math.floor(k/im.width)
				assert(im.v[k]&&maskAt(n,x,y))
				cut.v[k]=0
				for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
					const j=k+dx+im.width*dy
					if(x+dx>=0&&x+dx<im.width&&im.v[j])flood.add(j)
				}
			}
			assert.equal(flood.size,q.size)
			assert.equal(flood.size,n.mask.reduce((a,b)=>a+b,0))
			totals.full++
			assert(!review(base,cut).claims.some(t=>t.head===q.head))
		}
	}
	totals.linked+=links.length
	for(const m of models){
		const run=a=>resolve(a,m.allowUnlinked,m.reviewFill)
		assert.deepEqual(run(overlay),run(base))
		totals.solverChecks++
	}
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	assert.deepEqual(evalPage(page,dest,{}),before)
	totals.pages++
}
assert.equal(totals.pages,pages.length)
assert.equal(totals.solverChecks,pages.length*models.length)
console.log(totals)
