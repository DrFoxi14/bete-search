'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const stage=process.argv.includes('--row-return')?'pen-flag-row-return':'pen-flag-polarity'
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const changes=[]
let interruptions=0
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const g=a.res.graph
	for(const useInkPaths of [true,false]){
		const traces=[{flagLinks:[]},{flagLinks:[]}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		for(const k of ['stems','bars','dots','beams','ledgers','stemBeam'])assert.deepEqual(before[k],after[k])
		for(const [id,n] of traces[0].heads)assert.equal(new Map(traces[1].heads).get(id),n)
		for(const t of traces[0].flagLinks)assert(traces[1].flagLinks.some(q=>q.join()===t.join()))
		assert.equal(before.heads.fp.length-after.heads.fp.length,proofs.length)
		assert.equal(before.headStem.wrong,after.headStem.wrong)
		assert(after.flags.fp<=before.flags.fp)
		assert.equal(after.flags.found-before.flags.found,proofs.reduce((n,t)=>n+(t.arm?1:t.strokes.length),0))
		if(!useInkPaths)continue
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems)
		for(const p of proofs){
			const n=byId.get(H.get(p.head)),stem=S.get(p.stem)
			const h=b.relations.heads.find(q=>q.id===p.head)
			const s=b.relations.stems.find(q=>q.id===p.stem)
			assert(maskAt(n,Math.round(h.x),Math.round(h.y)))
			assert(n.out.includes(stem))
			assert.equal(h.duration,null)
			const flags=traces[1].flagLinks.filter(t=>t[0]===p.stem)
			assert.equal(flags.length,p.arm?1:p.strokes.length)
			if(p.arm){
				assert(p.paper.length&&p.paper.every(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)]))
				assert.equal(b.relations.links.headStem.find(t=>t.headId===h.id).contact,'gap')
				assert(p.tail.every(i=>g.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			}
			for(const [,id,level] of flags){
				assert(n.out.includes(id))
				assert.equal(byId.get(id).cls,'flag'+(4*2**level)+'th'+(s.dir==='sus'?'Up':'Down'))
			}
			changes.push({page,stem,head:n.id,kind:n.cls,flags})
		}
	}
	const [old,current]=scores(page+'.evidence')
	for(const t of old){
		const after=current.find(q=>q.stem===t.stem)
		for(const opt of t.options)assert(after.options.some(q=>['count','d','flag','hollow','reading','unlinked'].every(k=>q[k]===opt[k])))
	}
	for(const p of proofs){
		const ids=p.arm?[...p.shaft,...p.tail,...p.arm,p.closing]:[...(p.join||[]),...p.shaft,...p.tail,...p.strokes.flatMap(i=>a.relations.unexplained.find(t=>t.kind==='trăsătură'&&t.id===i).edges)]
		for(const i of ids){
			const v=im.v.slice()
			for(const [x,y] of g.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			interruptions++
		}
		apply(a,p)
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	for(const k of ['local','parallel','uniform']){
		for(const q of old.reports.filter(t=>t[k].hit))assert(current.reports.some(t=>key(t)===key(q)&&t[k].hit))
	}
}
console.log({changes,interruptions})
fs.writeFileSync(root+'score-'+stage+'/polarity-audit.json',JSON.stringify({changes,interruptions}))
