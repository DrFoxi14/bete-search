'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('grid-pair')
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
	const changes=next.r.signals.filter(t=>t.symbol!=null&&next.r.symbols.slice(old.r.symbols.length).some(z=>z.id===t.symbol)&&t.proof?.arms)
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
	assert.deepEqual(next.trace,old.trace)
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','coreFP','cond','cannib'].includes(k))assert.deepEqual(y[k],x[k])
	if(!n)continue
	const restored=structuredClone(next.r)
	const added=restored.links.accidentalHead.splice(old.r.links.accidentalHead.length)
	const accepted=new Set()
	let links=0,beamLinks=0
	for(const signal of changes.reverse()){
		const {proof:c,before}=signal
		const mark=restored.symbols.pop()
		assert(mark.hypothesis&&mark.kind==='diez'&&mark.id===signal.symbol)
		const ref=byId.get(x.heads.fp.find(f=>f.id===c.heads[0]).gt)
		assert.equal(ref.cls,'accidentalSharp')
		assert(!accepted.has(ref.id))
		accepted.add(ref.id)
		for(const [key,ids] of [['heads',c.heads],['stems',c.stems],['beams',c.beam==null?[]:[c.beam]]]){
			for(const id of ids){
				assert.equal(x[key].fp.find(t=>t.id===id).gt,ref.id)
				assert(!restored[key].some(t=>t.id===id))
			}
		}
		const inside=([x,y])=>{
			const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
			return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
		}
		const g=next.input.res.graph
		const samples=mark.edges.flatMap(id=>{
			const pts=g.edges.find(t=>t.id===id).points
			assert(pts.some(inside))
			return pts
		})
		for(const id of mark.masses)assert(inside([g.masses[id].x,g.masses[id].y]))
		const attached=added.filter(l=>l.symbol===mark.id)
		assert(attached.length<=1)
		for(const l of attached)assert(l.hypothesis&&ref.in.includes(new Map(next.trace.heads).get(l.head)))
		for(const [i,t] of before.accidentalHead.entries){
			const link=restored.links.accidentalHead[i]
			assert.equal(link.head,t.head)
			assert.equal(link.symbol,t.symbol)
			assert(link.prior.every(id=>restored.stems.some(s=>s.id===id)))
		}
		for(const id of c.stems){
			assert(!restored.beamGroups.flat().includes(id))
			assert(!restored.links.beamStem.some(t=>t.stemId===id))
			assert(!restored.links.headStem.some(t=>t.stemId===id))
			for(const s of restored.signals)assert(!s.stems?.includes(id)&&!s.near?.includes(id))
			for(const t of [...restored.unexplained,...restored.residual,...restored.disagree]){
				assert(!t.touches?.stems?.includes(id)&&!t.stemContacts?.some(z=>z.stem===id))
				assert(!t.touches?.beams?.includes(c.beam)&&!t.touches?.heads?.some(i=>c.heads.includes(i)))
			}
		}
		links+=before.headStem.entries.length
		beamLinks+=before.beamStem.entries.length
		assert.deepEqual(restored.signals.pop(),signal)
		for(const [key,{entries,remove,kept}] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)if(remove&&!kept?.includes(i))list.splice(i,0,t)
			else list[i]=t
		}
		report.push({page,ref:ref.id,head:attached.map(t=>new Map(next.trace.heads).get(t.head)),hits:samples.filter(inside).length,samples:samples.length})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	for(const k of ['heads','stems','beams']){
		const ids=changes.flatMap(t=>k==='beams'?(t.proof.beam==null?[]:[t.proof.beam]):t.proof[k])
		assert.deepEqual(y[k],{...x[k],idsr:x[k].idsr-ids.length,fp:x[k].fp.filter(t=>!ids.includes(t.id))})
	}
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr-links,unverifiable:x.headStem.unverifiable-links})
	assert.deepEqual(y.stemBeam,{...x.stemBeam,unverifiable:x.stemBeam.unverifiable-beamLinks})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
