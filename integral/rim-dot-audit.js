'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('rim-dot')
const counts={groups:0,before:0,after:0},report=[]
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.filter(t=>t.kind==='contur-cu-punct')
	const n=changes.length,x=old.e,y=next.e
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
	if(!n){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(y,x)
		continue
	}
	const after=new Map(next.trace.heads)
	for(const [id,v] of old.trace.heads)assert.equal(after.get(id),v)
	assert.equal(after.size,old.trace.heads.length+n)
	const added=n
	const mapped=new Map(next.trace.stems)
	for(const [id,v] of old.trace.stems)assert.equal(mapped.get(id),v)
	assert.equal(mapped.size,old.trace.stems.length+added)
	assert.deepEqual(next.trace.beams,old.trace.beams)
	for(const id of old.trace.stemIds)assert(next.trace.stemIds.includes(id))
	for(const k in x)if(!['heads','headStem','cond','stems','stemBeam','dots','coreFP'].includes(k))assert.deepEqual(y[k],x[k])
	const restored=structuredClone(next.r),recovered=[],links=[],dots=[]
	for(const signal of changes.reverse()){
		const {proof:c,before,heads:[id]}=signal
		const [stem]=signal.stems,shaft=mapped.get(stem),ref=byId.get(after.get(id))
		assert.equal(byId.get(shaft).cls,'stem')
		assert.equal(ref.cls,'noteheadHalf')
		assert(ref.out.includes(shaft))
		assert(x.heads.fn.some(t=>t.id===ref.id))
		recovered.push(ref.id)
		links.push(ref.id+':'+shaft)
		const {head:oldHead,stem:oldStem,mass}=c.replace
		const priorHead=x.heads.fp.find(q=>q.id===oldHead)
		assert.equal(priorHead.src,'augmentationDot')
		assert(x.stems.fp.some(q=>q.id===oldStem&&q.gt===ref.id))
		assert(!old.trace.stemIds.includes(shaft))
		const dot=byId.get(priorHead.gt),m=next.input.res.graph.masses[mass]
		assert(ref.out.includes(dot.id)&&!x.dots.foundIds.includes(dot.id))
		const u=Math.round(m.x)-dot.left,v=Math.round(m.y)-dot.top
		assert(u>=0&&u<dot.w&&v>=0&&v<dot.h&&dot.mask[u+v*dot.w])
		dots.push(dot.id)
		assert.deepEqual(restored.signals.pop(),signal)
		const d=restored.signals.pop()
		assert(d.hypothesis&&d.kind==='punct-ambiguu'&&d.dots===1)
		assert.deepEqual(d.items,[{kind:'masă',id:mass}])
		assert.deepEqual(d.heads,[id])
		assert.deepEqual(d.stems,[stem])
		const h=restored.heads.pop(),s=restored.stems.pop(),l=restored.links.headStem.pop()
		assert(h.id===id&&h.hypothesis&&h.hollow&&h.duration===null)
		assert(s.id===stem&&s.hypothesis&&l.stemId===stem&&l.headId===id)
		assert(restored.unexplained.some(t=>t.id===c.proof.stroke&&t.assignedStem===stem))
		for(const t of [...restored.unexplained,...restored.residual]){
			assert(!t.touches?.heads?.includes(oldHead)&&!t.touches?.stems?.includes(oldStem))
			assert(!t.stemContacts?.some(z=>z.stem===oldStem))
		}
		for(const [key,{entries,remove}] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)if(remove)list.splice(i,0,t)
			else list[i]=t
		}
		report.push({page,ref:ref.id,shaft,dot:dot.id})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	const drop=t=>changes.some(q=>q.proof.replace.stem===t.id)
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='stem'||!drop(t)))
	assert.deepEqual(y.stems,{...x.stems,tp:x.stems.tp+n,found:x.stems.found+n,fp:x.stems.fp.filter(t=>!drop(t))})
	assert.deepEqual(y.dots,{...x.dots,foundIds:[...x.dots.foundIds,...dots.reverse()],hyp:x.dots.hyp+n,tp:x.dots.tp+n,found:x.dots.found+n})
	const bc=x.stemBeam.beamCount
	assert.deepEqual(y.stemBeam,{...x.stemBeam,beamCount:{...bc,n:bc.n+added,exact:bc.exact+added}})
	const expected=structuredClone(x.heads)
	expected.tpMain+=n
	expected.fp=expected.fp.filter(t=>!changes.some(q=>q.proof.replace.head===t.id))
	expected.fn=expected.fn.filter(t=>!recovered.includes(t.id))
	expected.fillConf.noteheadHalf.gol+=n
	assert.deepEqual(y.heads,expected)
	assert.deepEqual(y.headStem,{...x.headStem,unverifiable:x.headStem.unverifiable-n,ok:x.headStem.ok+n,recalled:x.headStem.recalled+n,
		bothFound:x.headStem.bothFound+n,foundIds:[...x.headStem.foundIds,...links.reverse()]})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
