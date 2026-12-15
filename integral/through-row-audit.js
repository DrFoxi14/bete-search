'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const counts={groups:0,before:0,after:0},report=[]
function inside(n,[x,y]){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
for(const page of pages){
	const [old,next]=['row-bridge','through-row'].map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,stems:e.stems.found,beams:e.beams.found,bars:e.bars.found,
			ledgers:e.ledgers.found,headStem:e.headStem.recalled,stemBeam:e.stemBeam.recalled,
			falseHeads:e.heads.fp.length,falseBeams:e.beams.fp.length,wrongCounts:e.stemBeam.beamCount.wrong})){
			const sums=counts[stage]??={}
			sums[k]=(sums[k]||0)+v
		}
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.filter(a=>a.kind==='grindă-ambiguă'&&a.proof?.passes&&a.added)
	const bars=next.r.barlines.filter(t=>t.proof?.marks)
	const ledgers=next.r.unexplained.filter(u=>u.class==='linie-suplimentară'&&u.hypothesis&&!old.r.unexplained.some(t=>t.kind===u.kind&&t.id===u.id))
	const n=changes.length
	if(!n&&!bars.length)assert.deepEqual(next.input,old.input)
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
	for(const k of Object.keys(x))if(!['staves','heads','stems','beams','bars','headStem','stemBeam','coreFP','ledgers','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	const alerts=bars.filter(b=>old.r.systems.filter(s=>s.staves.some(i=>b.staves.includes(i))).length>1)
	assert.deepEqual(y.staves,{...x.staves,signals:[...x.staves.signals,...alerts.map(()=>'sisteme-ambigue')]})
	for(const b of alerts)assert(next.r.staffSignals.some(t=>t.barline===b.id&&t.kind==='sisteme-ambigue'))
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['systems','keyFragments','symbols','accidentalEvidence','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	assert.deepEqual(next.r.links.accidentalHead,old.r.links.accidentalHead)
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		assert(y[k].unverifiable<=x[k].unverifiable)
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	const added=changes.flatMap(a=>a.added).length
	assert.equal(y.heads.tpMain,x.heads.tpMain+added)
	assert.equal(y.stems.found,x.stems.found+n)
	assert.equal(y.beams.found,x.beams.found+2*n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+added)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+3*n)
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	for(const k of ['stems','bars','ledgers'])assert.deepEqual(y[k].fp,x[k].fp)
	assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!changes.some(a=>a.proof.head===t.id)))
	assert.deepEqual(y.beams.fp,x.beams.fp.filter(t=>!changes.some(a=>a.proof.beam===t.id)))
	for(const k of ['found','tp','idsr']){
		assert.equal(y.ledgers[k],x.ledgers[k]+ledgers.length)
		assert.equal(y.bars[k],x.bars[k]+bars.length)
	}
	const line=i=>next.input.res.lines.find(v=>v.id===i).points
	const staff=id=>{
		const st=y.clefTruth.find(t=>t.staff===id)
		assert(st?.strict)
		return byId.get(st.gt)
	}
	const restored=structuredClone(next.r.staves)
	for(const a of changes){
		const c=a.proof
		const row=restored.find(s=>s.id===c.staff).rows[c.row]
		assert.deepEqual(row.lineIds,[c.line])
		row.lineIds=[]
		const gt=staff(c.staff)
		const lanes=gt.out.map(i=>byId.get(i)).filter(t=>t.cls==='staffLine').sort((a,b)=>a.top-b.top)
		const samples=line(c.line).filter(p=>inside(lanes[c.row],p)).length
		assert(samples>0)
		assert.deepEqual(a.prior.beam,old.r.beams.find(b=>b.id===c.beam))
		assert(!next.r.beams.some(b=>b.id===c.beam))
		assert(!next.r.stems.some(s=>s.beams.includes(c.beam)))
		assert(!next.r.links.beamStem.some(t=>t.beamId===c.beam))
		for(const k of ['disagree','residual','unexplained'])assert(!next.r[k].some(t=>t.touches?.beams?.includes(c.beam)))
		const [beam,hook]=[c.beamLine,c.hook].map(i=>{
			const b=next.r.beams.find(b=>b.lineId===i)
			const [id]=new Map(next.trace.beams).get(b.id)
			assert(line(i).every(p=>inside(byId.get(id),p)))
			return id
		})
		const group=groups.find(g=>g.beams.includes(beam))
		assert(group.beams.includes(hook)&&status(group,next.r,next).complete&&!status(group,old.r,old).complete)
		assert(x.heads.fp.some(t=>t.id===c.head&&t.gt===beam))
		assert(x.beams.fp.some(t=>t.id===c.beam))
		const heads=[]
		for(const t of a.added){
			const h=next.r.heads.find(v=>v.id===t.head)
			const ref=byId.get(new Map(next.trace.heads).get(t.head))
			const stem=new Map(next.trace.stems).get(t.stem)
			assert(ref.out.includes(stem)&&ref.out.includes(gt.id)&&inside(ref,[h.x,h.y]))
			assert.equal(h.duration,null)
			assert.equal(h.hollow,undefined)
			heads.push({id:ref.id,stem,inside:line(t.line).filter(p=>inside(ref,p)).length,total:line(t.line).length})
		}
		for(const h of a.prior.heads)assert.equal(next.r.heads.find(t=>t.id===h.id).duration,null)
		report.push({page,heads,beam,hook,group,row:{id:lanes[c.row].id,samples,total:line(c.line).length}})
	}
	assert.deepEqual(restored,old.r.staves)
	for(const b of bars){
		const matches=x.bars.gtMissed.filter(t=>!y.bars.gtMissed.some(v=>t.id===v.id)&&line(b.lineId).every(p=>inside(byId.get(t.id),p)))
		assert.equal(matches.length,1)
		assert(byId.get(matches[0].id).in.some(i=>b.staves.every(j=>byId.get(i).out.includes(staff(j).id))))
	}
	for(const u of ledgers){
		const ref=byId.get(new Map(next.trace.heads).get(u.ledgerHeads[0]))
		const ids=ref.out.map(i=>byId.get(i)).filter(t=>t.cls==='legerLine')
		assert(ids.some(n=>u.edges.every(i=>next.input.res.graph.edges.find(e=>e.id===i).points.some(p=>inside(n,p)))))
	}
}
fs.writeFileSync(root+'through-row.json',JSON.stringify({counts,report},null,2))
console.log(counts)
