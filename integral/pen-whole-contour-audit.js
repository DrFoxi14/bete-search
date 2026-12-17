'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const stage=process.argv[2]||'pen-whole-contour'
assert(['pen-whole-contour','pen-row-contour','pen-space-contour','pen-mass-contour','pen-exterior-contour'].includes(stage))
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={whole:0,missing:0,withStem:0,withoutStem:0,newHeads:0,conditionalIntervals:0,unplaced:0,matchedAdjacent:0,newLedgers:0,interruptions:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const t={ledgerIds:[]},after=evalPage(page,root+'integral-'+stage,t)
	const assigned=new Map(t.heads.map(([id,n])=>[n,b.relations.heads.find(h=>h.id===id)]))
	for(const n of nodes.filter(n=>n.cls==='noteheadWhole')){
		counts.whole++
		const h=assigned.get(n.id)
		if(!h){
			counts.missing++
			const ink=[]
			for(let y=n.top;y<n.top+n.h;y++)for(let x=n.left;x<n.left+n.w;x++)if(maskAt(n,x,y))ink.push([x,y])
			for(const t of nodes.filter(q=>q.cls==='tie'&&ink.length&&ink.every(([x,y])=>maskAt(q,x,y)))){
				console.log(page,{whole:n.id,pixels:ink.length,containedInTie:t.id,ends:t.in})
			}
		}
		else if(h.stems.length)counts.withStem++
		else counts.withoutStem++
	}
	if(stage!=='pen-whole-contour'&&b.relations.heads.some(h=>h.source==='pen-whole-contour')){
		const system=read('score-'+stage+'/'+page+'.systemBars').model
		const branch=system.contours
		for(const {head,choices} of branch.domains){
			if(choices.length<3)continue
			const n=byId.get(new Map(t.heads).get(head))
			const trials=branch.adjacency.trials.filter(q=>q.head===head)
			const supported=[]
			for(const c of choices.filter(q=>q.placements?.length)){
				const neighbors=system.sides.filter(s=>s.staff===c.staff&&(s.bars[1]===c.bars[0]||s.bars[0]===c.bars[1]))
				const valid=c.placements.filter(p=>neighbors.every(s=>s.options.some(o=>o.ticks===p.total)))
				const trial=trials.find(q=>q.staff===c.staff)
				assert.equal(trial.status,!neighbors.length?'no-neighbor':valid.length?'compatible':'conflict')
				for(const q of trial.support){
					assert.equal(q.witnesses.length,neighbors.length)
					for(const [i,w] of q.witnesses.entries()){
						assert.deepEqual(w.bars,neighbors[i].bars)
						assert.deepEqual(w.options,neighbors[i].options.flatMap((o,j)=>o.ticks===q.total?[j]:[]))
					}
				}
				if(trial.status==='compatible')supported.push(c.staff)
			}
			if(supported.length===1&&trials.length===choices.length-1&&trials.every(q=>q.status!=='no-neighbor')){
				assert(after.clefTruth.some(q=>q.strict&&q.staff===supported[0]&&n.out.includes(q.gt)))
				counts.matchedAdjacent++
			}
		}
	}
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const prev={ledgerIds:[]},before=evalPage(page,root+'integral-'+stages[0],prev)
	for(const [id,n] of prev.heads)assert.equal(assigned.get(n).id,id)
	assert.deepEqual(before.heads.fp,after.heads.fp)
	assert.deepEqual(before.ledgers.fp,after.ledgers.fp)
	assert.deepEqual(prev.stems,t.stems)
	assert.deepEqual(prev.beams,t.beams)
	for(const id of prev.ledgerIds)assert(t.ledgerIds.includes(id))
	const gained=t.ledgerIds.filter(i=>!prev.ledgerIds.includes(i))
	const model=read('score-'+stage+'/'+page)
	const H=new Map(t.heads)
	for(const p of proofs){
		const h=b.relations.heads.find(q=>q.x===p.x&&q.y===p.y)
		const n=byId.get(H.get(h.id))
		assert.equal(n.cls,'noteheadWhole')
		assert(maskAt(n,Math.round(h.x),Math.round(h.y)))
		assert(before.heads.fn.some(t=>t.id===n.id))
		assert.equal(h.duration,null)
		assert.deepEqual(h.stems,[])
		assert(h.staves.some(i=>after.clefTruth.some(q=>q.staff===i&&q.strict&&n.out.includes(q.gt))))
		for(const id of h.staves)assert(model.open.some(o=>o.reason==='head-ownership'&&o.staff===id&&o.ref===h.id))
		const system=read('score-'+stage+'/'+page+'.systemBars').model
		const branch=system.contours
		assert(branch.unresolved.conditional&&!branch.unresolved.reconstructed)
		const domain=branch.domains.find(t=>t.head===h.id)
		assert.deepEqual(domain.choices.map(t=>t.staff),[null,...h.staves])
		const staff=after.clefTruth.find(t=>t.strict&&n.out.includes(t.gt))
		const choice=domain.choices.find(t=>t.staff===staff.staff)
		if(!choice.bars&&stage==='pen-mass-contour'){
			assert.equal(h.staff,staff.staff)
			assert.equal(choice.placements.length,0)
			const bars=b.relations.barlines.filter(t=>t.staves.includes(h.staff))
			assert(bars.length&&bars.every(t=>choice.u<t.U))
			assert.equal(choice.ticks,String(BigInt(model.unit)*4n))
			assert.equal(p.mass,a.res.graph.faces.find(f=>p.faces.includes(f.id)&&f.boundary.masses.length).boundary.masses[0])
			counts.unplaced++
		}else if(!choice.placements.length){
			assert.equal(h.staff,staff.staff)
			assert(system.blocked.some(t=>t.staff===choice.staff&&t.bars.join()===choice.bars.join()&&t.reasons.includes('overlap')))
			assert.equal(choice.ticks,String(BigInt(model.unit)*4n))
			counts.unplaced++
		}else{
			const U=q=>(q.left+q.w/2)*b.relations.frame.d[0]+(q.top+q.h/2)*b.relations.frame.d[1]
			const onStaff=nodes.filter(q=>q.out.includes(staff.gt))
			const separators=onStaff.filter(q=>q.cls==='measureSeparator').sort((x,y)=>U(x)-U(y))
			const order=choice.bars.map(id=>{
				const bar=b.relations.barlines.find(t=>t.id===id)
				const steps=Math.ceil(Math.max(Math.abs(bar.x2-bar.x1),Math.abs(bar.y2-bar.y1)))
				const hits=separators.filter(q=>q.out.some(i=>{
					const ink=byId.get(i)
					if(!/^barline/.test(ink.cls))return false
					for(let j=0;j<=steps;j++)if(maskAt(ink,Math.round(bar.x1+(bar.x2-bar.x1)*j/steps),Math.round(bar.y1+(bar.y2-bar.y1)*j/steps)))return true
					return false
				}))
				assert.equal(hits.length,1)
				return separators.indexOf(hits[0])
			})
			assert.equal(order[0]+1,order[1])
			const marks=onStaff.filter(q=>/^(notehead|rest)/.test(q.cls)&&U(separators[order[0]])<U(q)&&U(q)<U(separators[order[1]]))
			assert.deepEqual(marks.map(q=>q.id),[n.id])
			assert(!n.out.some(i=>byId.get(i).cls==='augmentationDot'))
			const ticks=String(BigInt(model.unit)*4n)
			assert.equal(choice.ticks,ticks)
			assert.deepEqual(choice.placements,[{option:null,index:0,onset:'0',total:ticks}])
			assert(branch.unresolved.blocked.some(t=>t.staff===choice.staff&&t.bars.join()===choice.bars.join()))
			counts.conditionalIntervals++
		}
		if(p.strokes.length)assert(gained.some(i=>n.out.includes(i)))
		for(const i of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges.find(e=>e.id===i).points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(q=>q.x===p.x&&q.y===p.y))
			counts.interruptions++
		}
		counts.newHeads++
		console.log(page,n.id,gained.filter(i=>n.out.includes(i)))
	}
	for(const p of proofs)apply(a,p)
	counts.newLedgers+=gained.length
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-','flag-trial-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	for(const k of ['local','parallel','uniform']){
		const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
		const prior=hits(old),now=hits(current)
		for(const id of prior)assert(now.has(id),id)
		console.log(prefix,k,[...now].filter(t=>!prior.has(t)))
	}
}
console.log(counts)
