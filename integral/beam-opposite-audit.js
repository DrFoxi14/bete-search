'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('beam-opposite')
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
	const changes=next.r.signals.slice(old.r.signals.length)
	const n=changes.length
	if(!n)assert.deepEqual(next.input,old.input)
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
	}
	for(const k of Object.keys(x))if(!['heads','headStem','cond'].includes(k))assert.deepEqual(y[k],x[k])
	const additions=[],removed=[],expected=structuredClone(old.r)
	const fill=structuredClone(x.heads.fillConf)
	for(const signal of changes){
		const {proof:c,before,heads:[id]}=signal
		assert.equal(signal.kind,'cap-ambiguu')
		const h=next.r.heads.find(t=>t.id===id),s=next.r.stems.find(t=>t.id===c.stem)
		const ref=byId.get(new Map(next.trace.heads).get(id))
		const stem=new Map(next.trace.stems).get(s.id)
		assert(inside(ref,[h.x,h.y])&&ref.out.includes(stem))
		assert.equal(h.duration,null)
		assert.equal(h.hollow,undefined)
		assert(h.hypothesis&&s.hypothesis)
		assert.deepEqual(h.alternatives,[{fill:'unresolved'}])
		assert.deepEqual(h.stems,[c.stem])
		assert.deepEqual(s.heads,[h.id])
		const group=groups.find(g=>g.heads.includes(ref.id))
		assert(group&&!status(group,old.r,old).complete&&status(group,next.r,next).heads.includes(ref.id))
		if(name==='beam-opposite')assert(status(group,next.r,next).complete)
		const oldStem=expected.stems.find(t=>t.id===c.stem)
		assert.deepEqual(oldStem,before.stem)
		const link={headId:id,stemId:s.id,contact:c.source,hypothesis:true}
		if(c.source==='gap'){
			const i=expected.heads.findIndex(t=>t.id===id),j=expected.links.headStem.findIndex(t=>t.headId===id)
			assert.deepEqual(expected.heads[i],before.head)
			assert.deepEqual(expected.links.headStem[j],before.link)
			assert(x.heads.fp.some(t=>t.id===id))
			assert.deepEqual(s.headPoint,oldStem.freePoint)
			assert(signal.reservedLines.includes(c.line))
			expected.heads[i]=h
			expected.links.headStem[j]=link
			removed.push(id)
		}else{
			assert(!before.head&&!before.link)
			expected.heads.push(h)
			expected.links.headStem.push(link)
		}
		if(name==='beam-row-gap'){
			assert.equal(c.source,'detached')
			assert(!oldStem.heads.length)
			const t=expected.unexplained.find(t=>t.kind==='masă'&&t.id===c.mass)
			assert.deepEqual(t,before.record)
			if(t)t.touches.heads.push(id)
			Object.assign(oldStem,{heads:[id],hypothesis:true})
		}else Object.assign(oldStem,{headPoint:s.headPoint,freePoint:s.freePoint,dir:null,heads:[id],hypothesis:true})
		expected.signals.push(signal)
		fill[ref.cls]['plin|gol']=(fill[ref.cls]['plin|gol']||0)+1
		additions.push(ref.id+':'+stem)
		report.push({page,ref:ref.id,stem,source:c.source,removed:c.head})
	}
	assert.deepEqual(next.input,{...old.input,relations:expected})
	const delta=n-removed.length
	assert.deepEqual(y.heads,{...x.heads,idsr:x.heads.idsr+delta,tpMain:x.heads.tpMain+n,fillConf:fill,
		fp:x.heads.fp.filter(t=>!removed.includes(t.id)),fn:x.heads.fn.filter(t=>!additions.some(k=>k.startsWith(t.id+':')))})
	const a=x.headStem,b=y.headStem
	assert.deepEqual({...b,foundIds:b.foundIds.slice().sort()},{...a,idsr:a.idsr+delta,ok:a.ok+n,recalled:a.recalled+n,
		bothFound:a.bothFound+n,unverifiable:a.unverifiable-removed.length,foundIds:[...a.foundIds,...additions].sort()})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
