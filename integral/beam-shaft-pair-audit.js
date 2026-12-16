'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('beam-shaft-pair')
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
	const changes=next.r.signals.filter(t=>t.proof?.shaft!=null&&t.proof?.retire!=null&&t.proof?.port!=null)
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
		for(const [id,value] of old.trace[k]){
			const change=k==='stems'&&changes.find(t=>t.proof.retire===id)
			assert.deepEqual(mapped.get(change?change.proof.keep:id),value)
		}
	}
	for(const k of Object.keys(x))if(!['heads','stems','headStem','beams','stemBeam','ledgers','cond','coreFP'].includes(k))assert.deepEqual(y[k],x[k])
	if(!n)continue
	const restored=structuredClone(next.r)
	const S=new Map(next.trace.stems),B=new Map(next.trace.beams),H=new Map(next.trace.heads)
	let chords=0,added=0,edges=0,ledgers=0
	const retired=new Set()
	for(const signal of changes.reverse()){
		const {proof:c,before,beams,released}=signal
		const ref=S.get(c.keep)
		assert(ref!=null&&ref===new Map(old.trace.stems).get(c.retire))
		assert(x.heads.fp.some(t=>t.id===c.head))
		assert(!restored.stems.some(s=>s.id===c.retire))
		for(const t of [...restored.unexplained,...restored.residual]){
			assert(!t.touches?.stems?.includes(c.retire)&&!t.stemContacts?.some(z=>z.stem===c.retire))
			assert(!t.touches?.beams?.some(i=>c.prior.includes(i)))
		}
		for(const t of restored.signals){
			assert(!t.stems?.includes(c.retire)&&!t.near?.includes(c.retire))
			if(c.chord==null)assert(!t.heads?.includes(c.head))
		}
		for(const id of c.prior){
			retired.add(id)
			assert(x.beams.fp.some(b=>b.id===id))
		}
		const group=groups.find(g=>g.stems.includes(ref))
		assert(group&&!status(group,old.r,old).complete&&status(group,next.r,next).complete)
		const h=restored.heads.find(t=>t.id===c.head)
		if(c.chord!=null){
			const target=byId.get(H.get(c.head)),u=Math.round(h.x)-target.left,v=Math.round(h.y)-target.top
			assert(u>=0&&v>=0&&u<target.w&&v<target.h&&target.mask[u+v*target.w])
			assert(target.out.includes(ref))
			assert.deepEqual(h.alternatives,[{fill:'unresolved'}])
			chords++
		}else assert(!h)
		for(const t of restored.heads.filter(h=>h.stems.some(i=>signal.stems.includes(i))))assert.equal(t.duration,null)
		const contacts=[]
		for(const id of beams.slice().reverse()){
			const b=restored.beams.pop()
			assert.equal(b.id,id)
			assert.equal(B.get(id).length,1)
			const target=B.get(id)[0]
			assert(!x.beams.foundIds.includes(target)&&y.beams.foundIds.includes(target))
			added++
			for(const sid of b.stems){
				const key=S.get(sid)+':'+target
				assert(y.stemBeam.foundIds.includes(key))
				contacts.push(key)
				edges++
			}
		}
		assert.deepEqual(restored.signals.pop(),signal)
		assert.deepEqual(restored.beamGroups.pop(),signal.stems)
		restored.links.beamStem=restored.links.beamStem.filter(t=>!beams.includes(t.beamId))
		restored.stems.splice(-2)
		restored.heads.splice(-(before.heads.entries.length-Number(!h)))
		if(h)assert.equal(restored.links.headStem.pop().headId,c.head)
		if(c.ledger!=null)ledgers++
		assert.equal(released.length,c.released.length)
		for(const id of released.slice().reverse()){
			const t=restored.unexplained.pop()
			assert.equal(t.id,id)
			const proof=c.released.find(z=>t.edges.includes(z.edge))
			assert.deepEqual(t.touches.stems,proof.touchesStem?[c.keep]:[])
			assert.deepEqual(t.touches.masses,proof.touchesMass?[c.chord]:[])
			assert(t.priorBeams.length&&t.priorBeams.every(i=>c.prior.includes(i)))
			if(t.class==='linie-suplimentară'){
				const samples=next.input.res.graph.edges.find(e=>e.id===proof.edge).points
				const masks=byId.get(H.get(c.head)).out.map(i=>byId.get(i)).filter(n=>n.cls==='legerLine')
				assert.equal(masks.filter(n=>samples.some(([x,y])=>{
					const u=Math.round(x)-n.left,v=Math.round(y)-n.top
					return u>=0&&v>=0&&u<n.w&&v<n.h&&n.mask[u+v*n.w]
				})).length,1)
			}
		}
		for(const [key,{entries,remove}] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)if(remove)list.splice(i,0,t)
			else list[i]=t
		}
		report.push({page,ref,head:H.get(c.head),contacts})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	assert.deepEqual(y.stems,{...x.stems,idsr:x.stems.idsr-n,tp:x.stems.tp-n,dup:x.stems.dup-n})
	assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!changes.some(q=>q.proof.head===t.id)))
	assert.deepEqual(y.beams.fp,x.beams.fp.filter(t=>!retired.has(t.id)))
	assert.equal(y.heads.tpMain,x.heads.tpMain+chords)
	assert.equal(y.beams.found,x.beams.found+added)
	assert.deepEqual(y.ledgers.fp,x.ledgers.fp)
	assert.equal(y.ledgers.found,x.ledgers.found+ledgers)
	for(const [k,d] of [['stemBeam',edges],['headStem',chords]]){
		assert.equal(y[k].recalled,x[k].recalled+d)
		assert.equal(y[k].wrong,x[k].wrong)
		for(const id of x[k].foundIds)assert(y[k].foundIds.includes(id))
	}
	assert(y.stemBeam.beamCount.wrong<x.stemBeam.beamCount.wrong)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
