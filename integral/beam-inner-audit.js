'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const {stages,name}=require('./beam-stages').select('beam-inner')
const existing=name==='beam-extra-contacts',open=name==='beam-open-chain'
const root='data/int-results/'
const counts={groups:0,before:0,after:0,found:0,wrong:0,unverifiable:0,beams:0,falseBeams:0,merged:0},report=[]
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	for(const group of connected(byId,targets.map(n=>({head:n.id})))){
		const a=status(group,old.r,old),b=status(group,next.r,next)
		counts.groups++
		if(a.complete){counts.before++;assert(b.complete)}
		if(b.complete)counts.after++
		for(const k of ['heads','stems','beams','hs','sb'])for(const pair of a[k])assert(b[k].includes(pair))
	}
	const {r,e:y,trace}=next,x=old.e
	counts.found+=y.stemBeam.foundIds.length
	counts.wrong+=y.stemBeam.wrong
	counts.unverifiable+=y.stemBeam.unverifiable
	counts.beams+=y.beams.foundIds.length
	counts.falseBeams+=y.beams.fp.length
	counts.merged+=trace.beams.filter(([,a])=>a.length>1).length
	const changes=r.signals.slice(old.r.signals.length),extra=[]
	if(!changes.length){
		assert.deepEqual(old.input,next.input)
		assert.deepEqual(x,y)
		continue
	}
	const beams=new Map(trace.beams),stems=new Map(trace.stems)
	for(const [id,refs] of old.trace.beams)assert.deepEqual(beams.get(id),refs)
	const expected=structuredClone(old.r),added=[]
	for(const signal of changes){
		const {proof:c,beams:[bundle,id],before}=signal
		assert.equal(signal.kind,'grindă-ambiguă')
		if(open){
			const refs=beams.get(bundle)
			assert.equal(refs.length,1)
			const m=byId.get(refs[0]),bar=r.beams.find(t=>t.id===bundle)
			assert(bar.hypothesis&&!x.beams.foundIds.includes(m.id))
			added.push(m.id)
			assert.deepEqual(bar.lineIds,[c.line])
			assert.deepEqual(bar.stems,c.stems)
			assert.deepEqual(bar.edges,c.tracks[0])
			const truth=new Set(m.in.flatMap(i=>byId.get(i).out.filter(j=>byId.get(j).cls==='stem')))
			assert.deepEqual(c.stems.map(i=>stems.get(i)).sort(),[...truth].sort())
			const affected=expected.stems.filter(s=>c.stems.includes(s.id))
			const heads=expected.heads.filter(h=>affected.some(s=>s.heads.includes(h.id)))
			assert.deepEqual(before,{stems:affected,heads})
			expected.beams.push(bar)
			expected.beamGroups.push(c.stems)
			for(const s of affected){
				assert.equal(s.beamCount,0)
				assert.deepEqual(s.beams,[])
				s.alternatives.push({source:'grindă-ambiguă',beamCount:0})
				s.beams.push(bundle)
				s.beamCount=1
				s.hypothesis=true
				expected.links.beamStem.push({stemId:s.id,beamId:bundle,hypothesis:true,contact:s.id===c.other?c.joint.contact:'joint'})
				extra.push(stems.get(s.id)+':'+m.id)
			}
			for(const h of heads){
				h.duration=null
				h.hypothesis=true
			}
			const points=next.input.res.lines.find(l=>l.id===c.line).points
			assert(points.length&&points.every(([x,y])=>{
				const u=Math.round(x)-m.left,v=Math.round(y)-m.top
				return u>=0&&u<m.w&&v>=0&&v<m.h&&m.mask[u+m.w*v]
			}))
			expected.signals.push(signal)
			report.push({page,ref:m.id,stems:c.stems.map(i=>stems.get(i)),contact:c.joint.contact,covered:points.length})
			continue
		}
		if(existing){
			const bar=expected.beams.find(b=>b.id===id)
			assert.deepEqual(bar,before.bar)
			assert.equal(beams.get(id).length,1)
			const ref=beams.get(id)[0]
			const affected=expected.stems.filter(s=>c.added.includes(s.id))
			assert.deepEqual(affected,before.stems)
			bar.hypothesis=true
			for(const s of affected){
				assert(!bar.stems.includes(s.id)&&!s.beams.includes(id))
				s.beams.push(id)
				s.hypothesis=true
				bar.stems.push(s.id)
				const contact=c.masses.some(t=>t.stem===s.id)?'mass':'joint'
				expected.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact})
				const key=stems.get(s.id)+':'+ref
				assert(!x.stemBeam.foundIds.includes(key)&&y.stemBeam.foundIds.includes(key))
				extra.push(key)
			}
			assert.deepEqual(bar.stems.slice().sort(),c.members.slice().sort())
			expected.signals.push(signal)
			report.push({page,ref,added:c.added.map(i=>stems.get(i)),unresolved:c.stems.filter(i=>!c.members.includes(i))})
			continue
		}
		const original=expected.beams.find(b=>b.id===bundle)
		assert.deepEqual(original,before.bundle)
		original.lineIds=original.lineIds.filter(i=>i!==c.line)
		original.hypothesis=true
		const bar=r.beams.find(b=>b.id===id)
		assert(bar.hypothesis)
		assert.deepEqual(bar.lineIds,[c.line])
		assert.deepEqual(bar.stems,c.subset)
		expected.beams.push(bar)
		const refs=beams.get(id)
		assert.equal(refs.length,1)
		const m=byId.get(refs[0])
		const actual=c.subset.map(i=>stems.get(i))
		const truth=new Set(m.in.flatMap(i=>byId.get(i).out.filter(j=>byId.get(j).cls==='stem')))
		assert.deepEqual(actual.slice().sort(),[...truth].sort())
		const points=next.input.res.lines.find(l=>l.id===c.line).points
		const covered=points.filter(([x,y])=>{
			const u=Math.round(x)-m.left,v=Math.round(y)-m.top
			return u>=0&&u<m.w&&v>=0&&v<m.h&&m.mask[u+m.w*v]
		}).length
		assert.equal(covered,points.length)
		const affected=expected.stems.filter(s=>c.subset.includes(s.id))
		assert.deepEqual(affected,before.stems)
		for(const s of affected){
			s.beams.push(id)
			s.hypothesis=true
			expected.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:s.id===c.terminal?'mass':'joint'})
			extra.push(stems.get(s.id)+':'+m.id)
		}
		expected.signals.push(signal)
		report.push({page,bundle,refs:beams.get(bundle),added:m.id,actual,covered})
	}
	assert.deepEqual(next.input,{...old.input,relations:expected})
	const beamsExpected=existing?x.beams:{...x.beams,idsr:x.beams.idsr+changes.length,tp:x.beams.tp+changes.length}
	const sb={...x.stemBeam,foundIds:[...x.stemBeam.foundIds,...extra].sort(),recalled:x.stemBeam.recalled+extra.length,ok:x.stemBeam.ok+extra.length}
	if(open){
		beamsExpected.foundIds=[...x.beams.foundIds,...added].sort()
		beamsExpected.found+=added.length
		sb.beamCount=structuredClone(x.stemBeam.beamCount)
		sb.beamCount.wrong-=extra.length
		sb.beamCount.ambiguousWithTruth+=extra.length
		sb.beamCount.errs['1→0']-=extra.length
		if(!sb.beamCount.errs['1→0'])delete sb.beamCount.errs['1→0']
	}
	const observed=open?{...y.beams,foundIds:y.beams.foundIds.slice().sort()}:y.beams
	assert.deepEqual({...y,beams:observed,stemBeam:{...y.stemBeam,foundIds:y.stemBeam.foundIds.slice().sort()},cond:x.cond},{...x,beams:beamsExpected,stemBeam:sb})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
