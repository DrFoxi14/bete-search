'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project,observe,match}=require('./score-sign-order')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {pixels}=require('./gap-mass')
const root='data/int-results/',src=root+'integral-paired-tails',dest=root+'integral-sign-order'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,known:0,open:0,added:0,full:0,restored:{},uniqueSources:0,solverChecks:0}
const open='becar-sau-diez',names={becar:'accidentalNatural',diez:'accidentalSharp'}
const reports=[]
const transfer={pages:0,known:0,open:0,restored:{},added:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const base=read(src+'/'+page),prior=JSON.stringify(base),trial=previous.signOrder
	const {relations:r,res:{graph:g}}=base
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withSignOrder(input,previous,im))===JSON.stringify(overlay),true)
	assert.deepEqual(im.v,ink)
	const symbols=r.symbols.map(s=>{
		const q=trial.claims.find(t=>t.symbol===s.id)
		if(!q)return s
		assert.equal(s.kind,open)
		return {...s,kind:q.kind,hypothesis:true,signOrder:q}
	})
	assert.deepEqual(overlay,{...base,relations:{...r,symbols}})
	if(trial.claims.length)assert.throws(()=>project(overlay,trial))
	const hide=ids=>({...base,relations:{...r,symbols:r.symbols.map(s=>ids.has(s.id)?{...s,kind:open}:s)}})
	const links=r.links.accidentalHead
	assert.deepEqual(review(hide(new Set(links.map(t=>t.symbol))),im).claims,[])
	const pool=observe(base,im),tests=[]
	// Keep the segmentation, head and all ink. Hide each type before
	// computing its prediction. No annotation has been read at this point.
	for(const {symbol} of links){
		const s=r.symbols.find(t=>t.id===symbol)
		const q=pool.find(t=>t.symbol===symbol)
		const result=review(hide(new Set([symbol])),im).claims.find(t=>t.symbol===symbol)
		assert.deepEqual(result,q&&match(pool,q))
		if(s.kind===open)totals.open++
		else totals.known++
		if(!result)continue
		const disabled=hide(new Set([symbol,...result.sources]))
		assert(!review(disabled,im).claims.some(t=>t.symbol===symbol))
		for(const id of result.sources){
			const source=pool.find(t=>t.symbol===id)
			assert(source&&!source.derived&&source.head!==q.head&&source.kind===result.kind)
			assert(![...source.ink].some(i=>q.ink.has(i)))
		}
		tests.push(result)
	}
	// Hold out a whole staff. The other staves on this very page are the
	// only examples. Never pool signatures from different manuscripts.
	const across=[]
	for(const {id} of r.staves){
		const held=links.filter(t=>r.symbols.some(s=>s.id===t.symbol&&s.staff===id))
		if(!held.length)continue
		const ids=new Set(held.map(t=>t.symbol))
		for(const t of held){
			const s=r.symbols.find(s=>s.id===t.symbol)
			transfer[s.kind===open?'open':'known']++
		}
		for(const q of review(hide(ids),im).claims.filter(t=>ids.has(t.symbol))){
			assert(q.sources.every(i=>!ids.has(i)))
			const sign=r.symbols.find(t=>t.id===q.symbol)
			if(sign.kind===open)transfer.added++
			else{
				assert.equal(q.kind,sign.kind)
				transfer.restored[q.kind]=(transfer.restored[q.kind]||0)+1
			}
			across.push(q)
		}
	}
	if(across.length)transfer.pages++
	const trace={},before=evalPage(page,src,trace),owners=new Map(trace.heads)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental'))
	for(const q of [...tests,...across]){
		const sign=r.symbols.find(t=>t.id===q.symbol)
		const pts=sign.edges.flatMap(i=>g.edges[i].points).concat((sign.masses||[]).flatMap(i=>pixels(g.masses[i])))
		const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
		const hits=marks.filter(n=>pts.some(p=>inside(n,p)))
		assert.equal(hits.length,1)
		const [n]=hits,h=gt.byId.get(owners.get(q.head))
		assert.equal(n.cls,names[q.kind])
		assert(h?.cls.startsWith('notehead')&&h.out.includes(n.id)&&n.in.includes(h.id))
		if(across.includes(q))continue
		if(sign.kind!==open){
			assert.equal(sign.kind,q.kind)
			totals.restored[q.kind]=(totals.restored[q.kind]||0)+1
			continue
		}
		totals.added++
		if(pts.every(p=>inside(n,p)))totals.full++
		const cut={...im,v:im.v.slice()}
		for(const [x,y] of pts)cut.v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!review(base,cut).claims.some(t=>t.symbol===q.symbol))
	}
	totals.uniqueSources+=new Set(trial.claims.flatMap(t=>t.sources)).size
	for(const m of models){
		const run=a=>resolve(a,m.allowUnlinked,m.reviewFill)
		assert.deepEqual(run(overlay),run(base))
		totals.solverChecks++
	}
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	assert.deepEqual(evalPage(page,dest,{}),before)
	reports.push({page,tests,across,added:trial.claims})
	totals.pages++
}
assert.equal(totals.pages,pages.length)
assert.equal(totals.solverChecks,pages.length*models.length)
fs.writeFileSync(root+'sign-order.json',JSON.stringify({totals,transfer,reports}))
console.log(totals,transfer)
