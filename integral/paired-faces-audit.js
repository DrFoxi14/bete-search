'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('paired-faces')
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
	const changes=next.r.signals.filter(t=>t.kind==='capete-pe-contururi')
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
	for(const key of ['heads','stems','beams']){
		const after=new Map(next.trace[key])
		for(const [id,v] of old.trace[key])assert.deepEqual(after.get(id),v)
		assert.equal(after.size,old.trace[key].length+(key==='beams'?0:n))
	}
	for(const k in x)if(!['heads','headStem','stems','stemBeam','coreFP','cond'].includes(k))assert.deepEqual(y[k],x[k])
	const restored=structuredClone(next.r),recovered=[],retired=[],links=[]
	for(const signal of changes.reverse()){
		const {proof:c,before,heads,stems:[stem]}=signal
		const refs=heads.map(id=>new Map(next.trace.heads).get(id))
		const ids=new Map(next.trace.stems),shaft=ids.get(stem),owner=refs[c.proof.k]
		assert.equal(byId.get(owner).cls,'noteheadHalf')
		assert.equal(byId.get(refs[1-c.proof.k]).cls,'noteheadWhole')
		assert.equal(byId.get(shaft).cls,'stem')
		assert(byId.get(owner).out.includes(shaft))
		assert(!old.trace.stemIds.includes(shaft))
		assert(x.heads.fn.some(t=>t.id===refs[1]))
		recovered.push(refs[1])
		retired.push(...c.stems)
		for(const id of c.stems)assert(x.stems.fp.some(t=>t.id===id&&refs.includes(t.gt)))
		const sign=restored.links.accidentalHead.pop()
		assert(sign.hypothesis&&sign.head===heads[c.proof.k]&&sign.symbol===c.symbol)
		const marks=byId.get(owner).out.filter(i=>byId.get(i).cls==='accidentalNatural')
		assert.equal(marks.length,1)
		const mark=byId.get(marks[0])
		const inside=([x,y])=>{
			const u=Math.round(x)-mark.left,v=Math.round(y)-mark.top
			return u>=0&&v>=0&&u<mark.w&&v<mark.h&&mark.mask[v*mark.w+u]
		}
		const symbol=restored.symbols.find(t=>t.id===sign.symbol)
		assert(symbol.hypothesis&&symbol.kind==='becar')
		for(const id of symbol.edges)assert(next.input.res.graph.edges.find(e=>e.id===id).points.some(inside))
		links.push(owner+':'+shaft)
		const link=restored.links.headStem.pop()
		assert(link.hypothesis&&link.stemId===stem&&link.headId===sign.head)
		const s=restored.stems.pop()
		assert(s.hypothesis&&s.id===stem)
		for(const id of [...heads].reverse()){
			const h=restored.heads.pop()
			assert(h.id===id&&h.hypothesis&&h.hollow&&h.duration===null)
			assert.deepEqual(h.stems,id===sign.head?[stem]:[])
		}
		assert.deepEqual(restored.signals.pop(),signal)
		for(const [key,{entries,remove}] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)if(remove)list.splice(i,0,t)
			else list[i]=t
		}
		report.push({page,refs,shaft,owner,natural:mark.id})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	assert.deepEqual(y.heads.fp,x.heads.fp)
	assert.deepEqual(y.heads.fn,x.heads.fn.filter(t=>!recovered.includes(t.id)))
	assert.equal(y.heads.tpMain,x.heads.tpMain+n)
	assert.deepEqual(y.stems,{...x.stems,idsr:x.stems.idsr-n,tp:x.stems.tp+n,found:x.stems.found+n,fp:x.stems.fp.filter(t=>!retired.includes(t.id))})
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='stem'||!retired.includes(t.id)))
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr-n,ok:x.headStem.ok+n,recalled:x.headStem.recalled+n,
		bothFound:x.headStem.bothFound+n,unverifiable:x.headStem.unverifiable-2*n,foundIds:[...x.headStem.foundIds,...links.reverse()]})
	const bc=x.stemBeam.beamCount
	assert.deepEqual(y.stemBeam,{...x.stemBeam,beamCount:{...bc,n:bc.n+n,exact:bc.exact+n}})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
