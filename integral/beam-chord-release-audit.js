'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {name,stages}=require('./beam-stages').select('beam-chord-release')
const span=name==='beam-flag-span'||name==='beam-flag-end'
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
	for(const [k,v] of Object.entries({stems:y.stems.found,stemGT:y.stems.gt,stemFP:y.stems.fp.length,heads:y.heads.tpMain,headFP:y.heads.fp.length,headStem:y.headStem.recalled,wrongHS:y.headStem.wrong,
		beams:y.beams.found,beamFP:y.beams.fp.length,stemBeam:y.stemBeam.recalled,wrongSB:y.stemBeam.wrong,
		wrongCounts:y.stemBeam.beamCount.wrong,dots:y.dots.found,dotGT:y.dots.gt,dotFP:y.dots.fp,ledgerFP:y.ledgers.fp.length,ledgers:y.ledgers.found,ledgerGT:y.ledgers.gt,flags:y.flags.found,flagFP:y.flags.fp})){
		counts[k]=(counts[k]||0)+v
	}
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['heads','stems','beams']){
		const mapped=new Map(next.trace[k])
		for(const [id,value] of old.trace[k])assert.deepEqual(mapped.get(id),value)
	}
	for(const k of Object.keys(x))if(!['heads','headStem','stems','beams','stemBeam','flags','ledgers','cond'].includes(k))assert.deepEqual(y[k],x[k])
	const delta=span?n:2*n
	let incidences=0
	const restored=structuredClone(next.r),retired=[]
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems),B=new Map(next.trace.beams)
	for(const signal of changes.slice().reverse()){
		const {proof:c,before,heads,stems,beams}=signal
		assert.equal(signal.kind,'grindă-ambiguă')
		assert.deepEqual(restored.beamGroups.pop(),stems)
		const fresh=restored.stems.pop()
		if(span){
			assert.equal(beams.length,1)
			assert.equal(fresh.id,stems[c.index])
			assert.deepEqual(stems.filter(i=>i!==fresh.id),c.members)
		}else{
			assert.equal(stems.length,3)
			assert.equal(beams.length,2)
			const anchor=restored.stems.find(s=>s.id===c.anchor),prior=before.stems.find(s=>s.id===c.anchor)
			assert.deepEqual(anchor.freePoint,prior.headPoint)
			assert.deepEqual(anchor.headPoint,prior.freePoint)
			assert.equal(fresh.id,stems[1])
		}
		assert(!old.trace.stems.some(t=>t[1]===S.get(fresh.id)))
		const group=groups.find(g=>g.heads.includes(H.get(heads[0])))
		assert(group&&!status(group,old.r,old).complete&&status(group,next.r,next).complete)
		const hits=[]
		for(const id of beams.slice().reverse()){
			const b=restored.beams.pop()
			assert.equal(b.id,id)
			assert.deepEqual(b.stems,id===beams[0]?stems:stems.slice(0,-1))
			const contacts=restored.links.beamStem.splice(-b.stems.length)
			assert.deepEqual(contacts.map(t=>t.stemId),b.stems)
			assert(contacts.every(t=>t.hypothesis&&t.beamId===id))
			if(span)for(const t of contacts)assert.equal(t.contact,t.stemId===c.anchor?(c.contact||'joint'):'detached')
			incidences+=contacts.length
			assert.equal(B.get(id).length,1)
			const mask=byId.get(B.get(id)[0]),pts=next.input.res.lines.find(l=>l.id===b.lineId).points
			hits.push({id:mask.id,hits:pts.filter(p=>inside(mask,p)).length,total:pts.length})
		}
		for(const [i,hid] of heads.entries()){
			const ref=byId.get(H.get(hid)),sid=stems[i]
			const h=restored.heads.find(t=>t.id===hid),s=next.r.stems.find(t=>t.id===sid)
			assert(ref.out.includes(S.get(sid)))
			assert(s.beams.every(id=>ref.out.includes(B.get(id)[0])))
			assert(h.hypothesis&&h.duration===null&&s.hypothesis)
			assert.deepEqual(s.heads,[hid])
			assert.deepEqual(s.alternatives.filter(a=>a.source==='grindă-ambiguă').map(a=>a.beamCount),s.beams.map((_,j)=>j))
			if(span){
				if(i!==c.index)continue
				assert(!old.trace.heads.some(t=>t[1]===ref.id))
			}else{
				if(!c.heads.includes(hid))continue
				assert(x.heads.fp.some(t=>t.id===hid))
				retired.push(hid)
			}
			assert(inside(ref,[h.x,h.y])&&h.hollow===undefined)
			assert.deepEqual(h.stems,[sid])
			assert.deepEqual(restored.links.headStem.find(t=>t.headId===hid),{headId:hid,stemId:sid,contact:'detached',hypothesis:true})
			if(c.headEdges){
				const pts=c.headEdges.flatMap(id=>next.input.res.graph.edges.find(t=>t.id===id).points)
				assert(pts.every(p=>inside(ref,p)))
				hits.push({id:ref.id,hits:pts.length,total:pts.length})
			}
			if(span&&c.stroke===undefined)continue
			const l=span?{id:c.stroke,edges:c.arms}:c.ledgers[i],record=restored.unexplained.find(t=>t.id===l.id&&t.kind==='trăsătură')
			assert.deepEqual(record.ledgerHeads,[hid])
			assert.equal(record.class,'linie-suplimentară')
			const pts=l.edges.flatMap(id=>next.input.res.graph.edges.find(t=>t.id===id).points)
			const masks=ref.out.map(id=>byId.get(id)).filter(m=>m.cls==='legerLine'&&pts.every(p=>inside(m,p)))
			assert.equal(masks.length,1)
			hits.push({id:masks[0].id,hits:pts.length,total:pts.length,contact:record.contact})
		}
		if(span){
			assert.equal(restored.heads.pop().id,heads[c.index])
			assert.equal(restored.links.headStem.pop().stemId,fresh.id)
		}
		for(const t of before.heads)restored.heads[restored.heads.findIndex(h=>h.id===t.id)]=t
		for(const t of before.stems)restored.stems[restored.stems.findIndex(s=>s.id===t.id)]=t
		for(const t of before.links||[])restored.links.headStem[restored.links.headStem.findIndex(a=>a.headId===t.headId)]=t
		for(const {key,i,t} of before.records)restored[key][i]=t
		report.push({page,heads:heads.map(i=>H.get(i)),stems:stems.map(i=>S.get(i)),hits})
	}
	restored.signals.splice(old.r.signals.length)
	assert.deepEqual(restored,old.r)
	assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!retired.includes(t.id)))
	assert.equal(y.heads.tpMain,x.heads.tpMain+delta)
	assert.deepEqual(y.stems,{...x.stems,tp:x.stems.tp+n,found:x.stems.found+n,idsr:x.stems.idsr+n})
	assert.deepEqual(y.beams.fp,x.beams.fp)
	assert.equal(y.beams.found,x.beams.found+delta)
	const ledgerDelta=span?changes.filter(t=>t.proof.stroke!==undefined).length:delta
	assert.deepEqual(y.ledgers,{...x.ledgers,missOwner:y.ledgers.missOwner,tp:x.ledgers.tp+ledgerDelta,found:x.ledgers.found+ledgerDelta,idsr:x.ledgers.idsr+ledgerDelta})
	assert.deepEqual(y.flags,{...x.flags,fpSrc:y.flags.fpSrc,fp:x.flags.fp-n,hyp:x.flags.hyp-n})
	for(const [k,d] of [['headStem',delta],['stemBeam',incidences]]){
		assert.equal(y[k].wrong,x[k].wrong)
		assert(y[k].unverifiable<=x[k].unverifiable)
		assert.equal(y[k].recalled,x[k].recalled+d)
		for(const id of x[k].foundIds)assert(y[k].foundIds.includes(id))
	}
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
