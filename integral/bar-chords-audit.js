'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const open=process.argv.includes('--open-pair')
const interior=process.argv.includes('--beam-interior')
const stages=interior?['open-pair','beam-interior']:open?['bar-chords','open-pair']:['through-row','bar-chords']
const counts={groups:0,before:0,after:0},report=[]
function inside(n,[x,y]){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const prior=interior?next.r.signals.filter(a=>a.kind==='cap-detașat'&&a.prior&&a.heads.some(i=>!old.r.heads.some(h=>h.id===i))).flatMap(a=>a.prior):[]
	const kept=old.r.signals.filter(a=>!prior.some(t=>JSON.stringify(a)===JSON.stringify(t)))
	if(interior)assert.deepEqual(next.r.signals.slice(0,kept.length),kept)
	const appended=next.r.signals.slice(kept.length)
	const changes=appended.filter(a=>a.kind==='grindă-ambiguă'&&(open?a.proof?.open:a.proof?.parts)&&a.added)
	const n=changes.length
	const dots=appended.filter(a=>a.kind==='punct-ambiguu'&&a.proof?.links)
	if(!n&&!dots.length)assert.deepEqual(next.input,old.input)
	for(const g of groups){
		const a=status(g,old.r,old),b=status(g,next.r,next)
		counts.groups++
		if(a.complete){
			counts.before++
			assert(b.complete)
		}
		if(b.complete)counts.after++
		for(const k of ['heads','stems','beams','hs','sb'])for(const t of a[k])assert(b[k].includes(t))
	}
	const x=old.e,y=next.e
	for(const k of ['heads','stems','beams']){
		const mapped=new Map(next.trace[k])
		for(const [id,value] of old.trace[k])assert.deepEqual(mapped.get(id),value)
		assert.deepEqual(y[k].fp,x[k].fp)
	}
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','bars','dots','coreFP','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['staves','columns','systems','keyFragments','symbols','accidentalEvidence','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	assert.deepEqual(next.r.links.accidentalHead,old.r.links.accidentalHead)
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		assert.equal(y[k].unverifiable,x[k].unverifiable)
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	const added=changes.flatMap(a=>a.added).length
	assert.equal(y.heads.tpMain,x.heads.tpMain+added)
	assert.equal(y.stems.found,x.stems.found+new Set(changes.flatMap(a=>a.stems)).size)
	assert.equal(y.beams.found,x.beams.found+(open?1:2)*n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+added)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+(interior?6:open?2:3)*n)
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	for(const [stage,e] of [['beforeTotals',x],['afterTotals',y]]){
		const sum=counts[stage]??={}
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,stems:e.stems.found,beams:e.beams.found,
			dots:e.dots.found,dotFP:e.dots.fp,bars:e.bars.found,barFP:e.bars.fp.length,headStem:e.headStem.recalled,stemBeam:e.stemBeam.recalled})){
			sum[k]=(sum[k]||0)+v
		}
	}
	const retired=open||interior?[]:changes.map(a=>a.proof.bar)
	assert.deepEqual(y.bars,{...x.bars,idsr:x.bars.idsr-retired.length,fp:x.bars.fp.filter(t=>!retired.includes(t.id))})
	assert.deepEqual(next.r.barlines,old.r.barlines.filter(t=>!retired.includes(t.id)))
	const ids=new Set(next.r.barlines.map(t=>t.id))
	for(const k of ['unexplained','residual','disagree'])for(const t of next.r[k]){
		assert(!t.touches?.barlines?.some(i=>retired.includes(i)))
		for(const m of t.measures||[])assert([...m.bars,...m.crosses||[]].every(i=>i===null||ids.has(i)))
	}
	for(const g of next.r.groups)assert(!g.bars.some(i=>retired.includes(i)))
	for(const t of next.r.signals)for(const b of t.bars||[]){
		assert(!b.bars?.some(i=>retired.includes(i)))
		assert(!b.units?.flat().some(i=>retired.includes(i)))
	}
	for(const a of changes){
		const c=a.proof
		if(interior){
			assert.deepEqual(next.r.unexplained,old.r.unexplained)
			assert.deepEqual(next.r.groups,old.r.groups)
			assert.equal(c.parts.length,3)
			assert.equal(c.paths.length,2)
		}else if(open){
			assert.deepEqual(c.open,['beam','head'])
			assert.deepEqual(next.r.signals.slice(0,old.r.signals.length),old.r.signals)
			assert.deepEqual(next.r.unexplained,old.r.unexplained)
			assert.deepEqual(next.r.groups,old.r.groups)
			assert.deepEqual(y.coreFP,x.coreFP)
			const [first]=a.added
			assert(next.r.links.headStem.some(t=>t.headId===first.head&&t.contact==='detached'&&t.hypothesis))
			assert(next.r.links.beamStem.some(t=>t.stemId===first.stem&&t.contact==='detached'&&t.hypothesis))
		}else{
			assert.deepEqual(old.r.barlines[a.prior.index],a.prior.bar)
			assert(x.bars.fp.some(v=>v.id===c.bar&&v.src==='stem'&&v.gt===new Map(next.trace.stems).get(a.stems[0])))
			for(const {key,i,value} of a.prior.records)assert.deepEqual(old.r[key][i],value)
		}
		const staff=y.clefTruth.find(t=>t.staff===c.staff)
		assert(staff?.strict)
		const heads=[],masks=[]
		for(const t of a.added){
			const h=next.r.heads.find(v=>v.id===t.head)
			const ref=byId.get(new Map(next.trace.heads).get(t.head))
			assert(ref.out.includes(staff.gt)&&inside(ref,[h.x,h.y]))
			assert(ref.out.includes(new Map(next.trace.stems).get(t.stem)))
			assert.equal(h.hollow,undefined)
			assert.equal(h.duration,null)
			if(open||interior){
				const m=next.input.res.graph.masses.find(m=>m.id===t.mass)
				const pixels=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,x)=>[x+a,y]))
				masks.push({head:ref.id,inside:pixels.filter(p=>inside(ref,p)).length,total:pixels.length})
			}else{
				const pts=next.input.res.lines.find(v=>v.id===t.line).points
				assert(pts.every(p=>inside(ref,p)))
			}
			heads.push(ref.id)
		}
		const group=groups.find(g=>heads.every(i=>g.heads.includes(i)))
		assert(group&&(interior||status(group,next.r,next).complete)&&!status(group,old.r,old).complete)
		const samples=(interior?c.paths.map(t=>t.line):open?[c.beam]:[c.beam,c.hook.line]).map(i=>{
			const b=next.r.beams.find(b=>b.lineId===i)
			const [id]=new Map(next.trace.beams).get(b.id)
			const pts=next.input.res.lines.find(v=>v.id===i).points
			assert(group.beams.includes(id))
			if(open||interior)assert(pts.every(p=>inside(byId.get(id),p)))
			return {id,inside:pts.filter(p=>inside(byId.get(id),p)).length,total:pts.length}
		})
		report.push({page,heads,group,samples,masks})
	}
	const gained=[]
	for(const d of dots)for(const t of d.proof.links){
		const h=byId.get(new Map(next.trace.heads).get(t.head))
		const m=next.input.res.graph.masses.find(m=>m.id===t.mass)
		const hits=nodes.filter(n=>n.cls==='augmentationDot'&&inside(n,[m.x,m.y]))
		assert.equal(hits.length,1)
		const [dot]=hits
		assert(dot.in.includes(h.id)&&h.out.includes(dot.id))
		assert(!x.dots.foundIds.includes(dot.id)&&!gained.includes(dot.id))
		const pixels=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
		assert(pixels.every(p=>inside(dot,p)))
		assert.equal(next.r.heads.find(v=>v.id===t.head).duration,null)
		gained.push(dot.id)
		report.push({page,head:h.id,dot:dot.id,pixels:pixels.length})
	}
	if(interior){
		assert(prior.every(t=>t.kind==='punct-ambiguu'))
		assert.equal(y.dots.fp,x.dots.fp-prior.length)
		assert.equal(y.dots.hyp,x.dots.hyp-prior.length)
		assert.deepEqual(y.dots.foundIds,x.dots.foundIds)
		assert.equal(y.dots.tp,x.dots.tp)
	}else assert.deepEqual(y.dots,{...x.dots,hyp:x.dots.hyp+dots.length,tp:x.dots.tp+dots.length,
		found:x.dots.found+gained.length,foundIds:[...x.dots.foundIds,...gained]})
}
fs.writeFileSync(root+stages[1]+'.json',JSON.stringify({counts,report},null,2))
console.log(counts)
