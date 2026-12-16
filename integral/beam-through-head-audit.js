'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {name,stages}=require('./beam-stages').select('beam-through-head')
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
	for(const k of Object.keys(x))if(!(name==='beam-route-cycle'&&k==='stems')&&!['heads','headStem','beams','stemBeam','cond','ledgers','dots'].includes(k))assert.deepEqual(y[k],x[k])
	const added=changes.filter(t=>t.kind==='punct-ambiguu').length
	assert.deepEqual({...y.dots,foundIds:[]},{...x.dots,foundIds:[],found:x.dots.found+added,hyp:x.dots.hyp+added,tp:x.dots.tp+added})
	for(const id of x.dots.foundIds)assert(y.dots.foundIds.includes(id))
	const retired=changes.flatMap(t=>t.before?.records||[]).filter(({t,key,i})=>t.class==='linie-suplimentară'&&!next.r[key][i].class).map(({t})=>t.id)
	assert.deepEqual(y.ledgers,{...x.ledgers,idsr:x.ledgers.idsr-retired.length,fp:x.ledgers.fp.filter(t=>!retired.includes(t.id))})
	assert.equal(x.ledgers.fp.length-y.ledgers.fp.length,retired.length)
	const restored=structuredClone(next.r),removed=[]
	let heads=0,beams=0,links=0
	for(const signal of changes.slice().reverse()){
		if(signal.kind==='punct-ambiguu')continue
		const {proof:c,before}=signal
		assert.equal(signal.kind,'grindă-ambiguă')
		for(const s of before.stems){
			const i=restored.stems.findIndex(t=>t.id===s.id),t=restored.stems[i]
			assert(t.hypothesis&&t.alternatives.some(a=>a.beamCount===s.beamCount))
			restored.stems[i]=s
		}
		for(const {key,i,t} of before.records)restored[key][i]=t
		if(name==='beam-route-cycle'){
			const s=restored.stems.pop(),h=restored.heads.pop(),link=restored.links.headStem.pop()
			assert.deepEqual(restored.beamGroups.pop(),signal.stems)
			assert.deepEqual(link,{stemId:s.id,headId:h.id,contact:'detached',hypothesis:true})
			assert.deepEqual(s.heads,[h.id])
			assert.deepEqual(h.stems,[s.id])
			assert(h.hypothesis&&s.hypothesis&&h.duration===null&&h.hollow===undefined)
			const ref=byId.get(new Map(next.trace.heads).get(h.id)),stem=new Map(next.trace.stems).get(s.id)
			assert(inside(ref,[h.x,h.y])&&ref.out.includes(stem))
			assert(!old.trace.heads.some(t=>t[1]===ref.id)&&!old.trace.stems.some(t=>t[1]===stem))
			const group=groups.find(g=>g.heads.includes(ref.id))
			assert(!status(group,old.r,old).complete&&status(group,next.r,next).complete)
			for(const t of before.heads)restored.heads[restored.heads.findIndex(h=>h.id===t.id)]=t
			heads++
		}
		if(c.witnesses){
			assert.deepEqual(restored.beamGroups.pop(),c.stems)
			assert(x.heads.fp.some(t=>t.id===c.head))
			removed.push(c.head)
			for(const w of c.witnesses){
				const h=next.r.heads.find(h=>h.stems.includes(w.stem)),ref=byId.get(new Map(next.trace.heads).get(h.id))
				assert(inside(ref,[h.x,h.y])&&ref.out.includes(new Map(next.trace.stems).get(w.stem)))
				assert(h.hypothesis&&h.duration===null&&h.hollow===undefined)
				heads++
			}
			const fresh=restored.heads.pop()
			assert.equal(restored.links.headStem.pop().headId,fresh.id)
			restored.links.headStem[restored.links.headStem.findIndex(t=>t.headId===c.head)]=before.link
			for(const h of before.heads)restored.heads[restored.heads.findIndex(t=>t.id===h.id)]=h
		}
		for(const id of signal.beams.slice().reverse()){
			const b=restored.beams.pop()
			assert.equal(b.id,id)
			const refs=[...new Map(next.trace.beams).get(id)]
			assert.equal(refs.length,1)
			for(const t of restored.links.beamStem.splice(-b.stems.length)){
				assert(t.hypothesis&&t.beamId===id&&b.stems.includes(t.stemId))
				links++
			}
			beams++
			const ref=byId.get(refs[0]),pts=next.input.res.lines.find(l=>l.id===b.lineId).points
			const hits=pts.filter(p=>inside(ref,p)).length
			const record={page,refs,stems:b.stems,heads,hits,total:pts.length}
			if(b.hook){
				assert.equal(hits,pts.length)
				const head=byId.get(new Map(next.trace.heads).get(c.head))
				const dots=head.out.map(i=>byId.get(i)).filter(n=>n.cls==='augmentationDot')
				assert.equal(dots.length,1)
				const [dot]=dots,m=next.input.res.graph.masses[c.dot]
				assert(y.dots.foundIds.includes(dot.id)&&x.dots.foundIds.includes(dot.id)===c.existing)
				let pixels=0
				for(const [y,l,h] of m.runs)for(let x=l;x<=h;x++){
					assert(inside(dot,[x,y]))
					pixels++
				}
				const g=groups.find(g=>g.beams.includes(ref.id))
				assert(g.heads.includes(head.id)&&!status(g,old.r,old).complete&&status(g,next.r,next).complete)
				assert.equal(next.r.signals.filter(t=>t.items?.some(a=>a.kind==='masă'&&a.id===c.dot)).length,1)
				assert(next.r.heads.filter(h=>[c.stem,c.previous].some(i=>h.stems.includes(i))).every(h=>h.duration===null))
				record.dot={ref:dot.id,pixels,existing:c.existing}
			}
			report.push(record)
		}
	}
	restored.signals.splice(old.r.signals.length)
	assert.deepEqual(restored,old.r)
	if(name==='beam-route-cycle')assert.deepEqual(y.stems,{...x.stems,tp:x.stems.tp+n,found:x.stems.found+n,idsr:x.stems.idsr+n})
	assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!removed.includes(t.id)))
	assert.equal(y.heads.tpMain,x.heads.tpMain+heads)
	assert.deepEqual(y.beams.fp,x.beams.fp)
	assert.equal(y.beams.found,x.beams.found+beams)
	for(const [k,d] of [['headStem',heads],['stemBeam',links]]){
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
