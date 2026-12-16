'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {name,stages}=require('./beam-stages').select('beam-bar-crossing')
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
		wrongCounts:y.stemBeam.beamCount.wrong,dots:y.dots.found,dotGT:y.dots.gt,dotFP:y.dots.fp,ledgerFP:y.ledgers.fp.length,ledgers:y.ledgers.found,ledgerGT:y.ledgers.gt,flags:y.flags.found,flagFP:y.flags.fp,barFP:y.bars.fp.length,bars:y.bars.found})){
		counts[k]=(counts[k]||0)+v
	}
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['heads','stems','beams']){
		const mapped=new Map(next.trace[k])
		for(const [id,value] of old.trace[k])assert.deepEqual(mapped.get(id),value)
	}
	for(const k of Object.keys(x))if(!['heads','headStem','stems','beams','stemBeam','bars','coreFP','flags','ledgers','cond'].includes(k))assert.deepEqual(y[k],x[k])
	const restored=structuredClone(next.r),retired=[],bars=[]
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems),B=new Map(next.trace.beams)
	let incidences=0
	for(const signal of changes.slice().reverse()){
		const {proof:c,before,heads,stems,beams}=signal
		assert.equal(signal.kind,'grindă-ambiguă')
		assert.deepEqual(restored.beamGroups.pop(),stems)
		assert.equal(beams.length,1)
		const fresh=restored.stems.pop(),b=restored.beams.pop()
		assert.equal(fresh.id,stems[c.index])
		assert.equal(b.id,beams[0])
		assert.deepEqual(b.stems,stems)
		const contacts=restored.links.beamStem.splice(-stems.length)
		assert.deepEqual(contacts.map(t=>t.stemId),stems)
		assert(contacts.every(t=>t.hypothesis&&t.beamId===b.id&&t.contact==='joint'))
		incidences+=contacts.length
		assert.equal(B.get(b.id).length,1)
		const mask=byId.get(B.get(b.id)[0]),pts=next.input.res.lines.find(l=>l.id===b.lineId).points
		const hits=[{id:mask.id,hits:pts.filter(p=>inside(mask,p)).length,total:pts.length}]
		const group=groups.find(g=>g.beams.includes(mask.id))
		assert(group&&!status(group,old.r,old).complete&&status(group,next.r,next).complete)
		const falseBar=x.bars.fp.find(t=>t.id===c.bar),falseHead=x.heads.fp.find(t=>t.id===c.retired)
		assert.equal(falseBar.src,'stem')
		assert.equal(falseBar.gt,S.get(fresh.id))
		assert.equal(falseHead.src,'beam')
		assert.equal(falseHead.gt,mask.id)
		retired.push(c.retired)
		bars.push(c.bar)
		for(const [i,hid] of heads.entries()){
			const ref=byId.get(H.get(hid)),sid=stems[i]
			const h=restored.heads.find(t=>t.id===hid),s=next.r.stems.find(t=>t.id===sid)
			assert(ref.out.includes(S.get(sid))&&ref.out.includes(mask.id))
			assert(h.hypothesis&&h.duration===null&&s.hypothesis)
			assert.deepEqual(s.heads,[hid])
			assert.deepEqual(s.beams,beams)
			assert(s.alternatives.some(a=>a.source==='grindă-ambiguă'&&a.beamCount===0))
			if(hid!==c.retired)continue
			assert(inside(ref,[h.x,h.y])&&h.hollow===undefined)
			assert.deepEqual(h.stems,[sid])
			assert.deepEqual(restored.links.headStem[before.j],{headId:hid,stemId:sid,contact:'branch',hypothesis:true})
			const l=restored.unexplained.find(t=>t.id===c.records[0]&&t.kind==='trăsătură')
			assert.deepEqual(l.ledgerHeads,[hid])
			assert.equal(l.class,'linie-suplimentară')
			const points=l.edges.flatMap(id=>next.input.res.graph.edges.find(t=>t.id===id).points)
			const masks=ref.out.map(id=>byId.get(id)).filter(m=>m.cls==='legerLine'&&points.every(p=>inside(m,p)))
			assert.equal(masks.length,1)
			hits.push({id:masks[0].id,hits:points.length,total:points.length})
		}
		for(const t of before.heads)restored.heads[restored.heads.findIndex(h=>h.id===t.id)]=t
		for(const t of before.stems)restored.stems[restored.stems.findIndex(s=>s.id===t.id)]=t
		restored.links.headStem[before.j]=before.link
		for(const {key,i,t} of before.records)restored[key][i]=t
		const {bar,index,records}=before.boundary
		assert.equal(bar.id,c.bar)
		assert(!next.r.groups.some(t=>t.bars.includes(c.bar)))
		for(const {key,i,value} of records){
			const t=next.r[key][i]
			assert(!t.touches?.barlines?.includes(c.bar))
			assert(!t.measures?.some(m=>m.bars.includes(c.bar)||m.crosses?.includes(c.bar)))
			restored[key][i]=value
		}
		restored.barlines.splice(index,0,bar)
		report.push({page,heads:heads.map(i=>H.get(i)),stems:stems.map(i=>S.get(i)),hits})
	}
	restored.signals.splice(old.r.signals.length)
	assert.deepEqual(restored,old.r)
	assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!retired.includes(t.id)))
	assert.equal(y.heads.tpMain,x.heads.tpMain+n)
	assert.deepEqual(y.bars,{...x.bars,idsr:x.bars.idsr-n,fp:x.bars.fp.filter(t=>!bars.includes(t.id))})
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='bar'||!bars.includes(t.id)))
	assert.deepEqual(y.stems,{...x.stems,tp:x.stems.tp+n,found:x.stems.found+n,idsr:x.stems.idsr+n})
	assert.deepEqual(y.beams.fp,x.beams.fp)
	assert.equal(y.beams.found,x.beams.found+n)
	assert.deepEqual(y.ledgers,{...x.ledgers,missOwner:y.ledgers.missOwner,tp:x.ledgers.tp+n,found:x.ledgers.found+n,idsr:x.ledgers.idsr+n})
	assert.deepEqual(y.flags,{...x.flags,fpSrc:y.flags.fpSrc,fp:x.flags.fp-n,hyp:x.flags.hyp-n})
	for(const [k,d] of [['headStem',n],['stemBeam',incidences]]){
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
