'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {name,stages}=require('./beam-stages').select('beam-ladder')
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
		wrongCounts:y.stemBeam.beamCount.wrong,dots:y.dots.found,dotGT:y.dots.gt,dotFP:y.dots.fp,ledgerFP:y.ledgers.fp.length})){
		counts[k]=(counts[k]||0)+v
	}
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['heads','stems','beams']){
		const mapped=new Map(next.trace[k])
		for(const [id,value] of old.trace[k])assert.deepEqual(mapped.get(id),value)
	}
	for(const k of Object.keys(x))if(!['heads','headStem','stems','beams','stemBeam','coreFP','cond'].includes(k))assert.deepEqual(y[k],x[k])
	const restored=structuredClone(next.r)
	const retired=[],replaced=[]
	let added=0,pairs=0
	for(const signal of changes.slice().reverse()){
		const {proof:c,before,heads,stems,beams}=signal
		assert.equal(signal.kind,'grindă-ambiguă')
		assert.equal(heads.length,stems.length)
		assert.equal(beams.length,2)
		assert.deepEqual(restored.beamGroups.pop(),stems)
		assert(x.heads.fp.some(t=>t.id===c.head))
		assert(x.stems.fp.some(t=>t.id===c.replace))
		retired.push(c.head)
		replaced.push(c.replace)
		const H=new Map(next.trace.heads),S=new Map(next.trace.stems),B=new Map(next.trace.beams)
		const refs=beams.map(i=>B.get(i))
		assert(refs.every(a=>a.length===1))
		const group=groups.find(g=>g.heads.includes(H.get(c.head)))
		assert(group&&!status(group,old.r,old).complete&&status(group,next.r,next).complete)
		const maskHits=[]
		for(const id of beams.slice().reverse()){
			const b=restored.beams.pop()
			assert.equal(b.id,id)
			assert.deepEqual(b.stems,stems)
			const mask=byId.get(B.get(id)[0]),pts=next.input.res.lines.find(l=>l.id===b.lineId).points
			maskHits.push({id:mask.id,hits:pts.filter(p=>inside(mask,p)).length,total:pts.length})
			const contacts=restored.links.beamStem.splice(-stems.length)
			assert.deepEqual(contacts.map(t=>t.stemId),stems)
			assert(contacts.every(t=>t.hypothesis&&t.beamId===id))
		}
		for(let i=heads.length-1;i>=0;i--){
			const hid=heads[i],sid=stems[i]
			const h=restored.heads.find(t=>t.id===hid),s=restored.stems.find(t=>t.id===sid)
			const ref=byId.get(H.get(hid))
			assert(inside(ref,[h.x,h.y])&&ref.out.includes(S.get(sid)))
			assert(refs.every(([id])=>ref.out.includes(id)))
			assert(h.hypothesis&&h.duration===null&&h.hollow===undefined&&s.hypothesis)
			assert.deepEqual(h.stems,[sid])
			assert.deepEqual(s.heads,[hid])
			assert.deepEqual(s.beams,beams)
			assert.deepEqual(s.alternatives.filter(a=>a.source==='grindă-ambiguă').map(a=>a.beamCount),[0,1])
			const j=restored.links.headStem.findIndex(t=>t.stemId===sid)
			assert.deepEqual(restored.links.headStem[j],{stemId:sid,headId:hid,contact:'detached',hypothesis:true})
			if(hid===c.head||hid===c.peer){
				restored.heads[restored.heads.indexOf(h)]=before.heads.find(t=>t.id===hid)
				restored.stems[restored.stems.indexOf(s)]=before.stems.find(t=>t.id===sid)
				restored.links.headStem[j]=before.links.find(t=>t.headId===hid)
			}else{
				assert.equal(restored.heads.pop(),h)
				assert.equal(restored.stems.pop(),s)
				assert.equal(j,restored.links.headStem.length-1)
				restored.links.headStem.pop()
				added++
			}
			pairs++
		}
		for(const {key,i,t} of before.records)restored[key][i]=t
		report.push({page,heads:heads.map(i=>H.get(i)),stems:stems.map(i=>S.get(i)),maskHits})
	}
	restored.signals.splice(old.r.signals.length)
	assert.deepEqual(restored,old.r)
	assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!retired.includes(t.id)))
	assert.equal(y.heads.tpMain,x.heads.tpMain+added+n)
	assert.deepEqual(y.stems,{...x.stems,tp:x.stems.tp+added+n,found:x.stems.found+added+n,idsr:x.stems.idsr+added,fp:x.stems.fp.filter(t=>!replaced.includes(t.id))})
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='stem'||!replaced.includes(t.id)))
	assert.deepEqual(y.beams.fp,x.beams.fp)
	assert.equal(y.beams.found,x.beams.found+2*n)
	for(const [k,d] of [['headStem',pairs],['stemBeam',pairs*2]]){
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
