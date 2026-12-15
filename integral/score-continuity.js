'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const incidence=process.argv.includes('--incidence')
const staffCycle=incidence||process.argv.includes('--staff-cycle')
const cross=staffCycle||process.argv.includes('--cross')
const term=cross||process.argv.includes('--term')
const anchors=term||process.argv.includes('--anchors')
const groups=anchors||process.argv.includes('--groups')
const junctions=groups||process.argv.includes('--junctions')
const detached=junctions||process.argv.includes('--detached')
const loops=detached||process.argv.includes('--loops')
const pairs=loops||process.argv.includes('--pairs')
const root='data/int-results',dirs=(incidence?['integral-staff-cycle','integral-incidence']:staffCycle?['integral-cross','integral-staff-cycle']:cross?['integral-term','integral-cross']:term?['integral-anchors','integral-term']:anchors?['integral-groups','integral-anchors']:groups?['integral-junctions','integral-groups']:junctions?['integral-detached','integral-junctions']:detached?['integral-loops','integral-detached']:loops?['integral-pairs','integral-loops']:pairs?['integral-continuity','integral-pairs']:['integral-shared','integral-continuity']).map(t=>root+'/'+t)
const diff=(a,b)=>a.filter(id=>!b.includes(id))
const read=f=>JSON.parse(fs.readFileSync(f+'.json','utf8'))
const sum=[{},{}],report=[],profile={missingBoth:0,missingStemOnly:0,chord:0,beamWithAnchors:0,singleBeam:0}
if(detached)profile.singleFull={total:0,recovered:0,beamed:0,knownBeam:0,withoutMass:0,overlap:0,adjacent:0,separate:0}
if(junctions)profile.overlap={total:0,recovered:0,beamed:0,withoutMass:0}
const inside=(n,x,y)=>{
	const i=Math.round(x)-n.left,j=Math.round(y)-n.top
	return i>=0&&j>=0&&i<n.w&&j<n.h&&!!n.mask[j*n.w+i]
}
// Compare annotated masks only in the evaluator. No dilation in the detector.
function contact(head,stem){
	let result='separate'
	for(let y=0;y<head.h;y++)for(let x=0;x<head.w;x++)if(head.mask[y*head.w+x]){
		const i=x+head.left,j=y+head.top
		if(inside(stem,i,j))return 'overlap'
		if(result==='separate'){
			for(const a of [-1,0,1])for(const b of [-1,0,1])if(inside(stem,i+a,j+b))result='adjacent'
		}
	}
	return result
}
for(const page of pages){
	const cases=[]
	const [base,next]=dirs.map(d=>read(d+'/'+page))
	const [before,after]=dirs.map((d,i)=>{
		const trace={}
		const e=evalPage(page,d,trace)
		const measures={heads:e.heads.tpMain,stems:e.stems.found,beams:e.beams.found,hs:e.headStem.recalled,sb:e.stemBeam.recalled,
			fpHeads:e.heads.fp.length,fpStems:e.stems.fp.length,fpBeams:e.beams.fp.length,wrongHS:e.headStem.wrong,wrongSB:e.stemBeam.wrong,wrongCounts:e.stemBeam.beamCount.wrong}
		for(const [k,v] of Object.entries(measures))sum[i][k]=(sum[i][k]||0)+v
		return {e,trace}
	})
	const {e:a,trace:x}=before,{e:b,trace:y}=after
	const changes=read(dirs[1]+'/'+page+'.changes')
	const splits=new Map(changes.filter(t=>term&&t.parent!==undefined).map(t=>[t.parent,t]))
	const aliases=new Map()
	for(const t of changes.filter(t=>cross&&t.merged)){
		const [id,removed]=t.merged
		const orig=t.merged.map(i=>base.relations.beams.find(b=>b.id===i))
		const current=next.relations.beams.find(b=>b.id===id)
		for(const v of orig){
			assert.deepEqual(v.lineIds,current.lineIds)
			assert.deepEqual(new Map(x.beams).get(v.id),new Map(y.beams).get(id))
		}
		assert.deepEqual([...new Set(orig.flatMap(v=>v.stems))].sort(),[...current.stems].sort())
		assert(!next.relations.beams.some(b=>b.id===removed))
		aliases.set(removed,id)
	}
	assert.deepEqual(base.brain,next.brain)
	for(const k of ['L4','staves','bars','flags','dots','ledgers','clefTruth'])assert.deepEqual(a[k],b[k],page+' '+k)
	for(const k of ['heads','stems','beams']){
		const now=new Map(y[k])
		for(const [id,g] of x[k]){
			if(k==='beams'&&splits.has(id)){
				const {children,added}=splits.get(id)
				const original=base.relations.beams.find(t=>t.id===id)
				const parts=children.map(i=>next.relations.beams.find(t=>t.id===i))
				assert.deepEqual(parts.flatMap(t=>t.lineIds),original.lineIds)
				for(const t of parts){
					const extended=added&&added.line===t.lineId
					assert.deepEqual(t.stems,extended?[...original.stems,added.id]:original.stems)
				}
				assert.deepEqual(children.flatMap(i=>now.get(i)).sort(),[...g].sort())
			}else if(k==='beams')assert.deepEqual(diff(g,now.get(aliases.get(id)??id)||[]),[])
			else assert.equal(now.get(id),g,page+' reassigned '+k)
		}
		for(const f of b[k].fp)assert.deepEqual(f,a[k].fp.find(t=>t.id===f.id),page+' false '+k)
	}
	for(const k of ['headStem','stemBeam','beams'])assert.deepEqual(diff(a[k].foundIds,b[k].foundIds),[])
	for(const k of ['headStem','stemBeam']){
		assert(b[k].wrong<=a[k].wrong)
		assert(b[k].unverifiable<=a[k].unverifiable)
	}
	assert(b.stemBeam.beamCount.wrong<=a.stemBeam.beamCount.wrong)
	assert.deepEqual(diff(x.stemIds,y.stemIds),[])
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	if(pairs){
		// Reject even a single new count error hidden by an improvement elsewhere.
		for(const [id,g] of y.stems){
			const heads=byId.get(g).in.map(i=>byId.get(i)).filter(h=>/^notehead(Full|Half|Whole|FullSmall|HalfSmall)$/.test(h.cls))
			const count=new Set(heads.flatMap(h=>h.out).filter(i=>byId.get(i).cls==='beam')).size
			const matches=s=>s.beamCount===count||s.alternatives?.some(a=>a.source!=='steag'&&a.beamCount===count)
			const prev=base.relations.stems.find(s=>s.id===id)
			if(!prev||matches(prev))assert(matches(next.relations.stems.find(s=>s.id===id)),page+' beam count '+id)
		}
	}
	const oldHeads=new Set(x.heads.map(t=>t[1]))
	for(const n of nodes){
		const notes=n.in.map(i=>byId.get(i)).filter(h=>h.cls.startsWith('notehead'))
		if(n.cls==='stem'&&!x.stemIds.includes(n.id)){
			if(detached&&notes.length===1&&notes[0].cls==='noteheadFull'&&!oldHeads.has(notes[0].id)){
				const cohort=profile.singleFull
				cohort.total++
				const h=notes[0],beams=h.out.filter(i=>byId.get(i).cls==='beam')
				const found=y.stemIds.includes(n.id),mask=contact(h,n)
				const mass=base.res.graph.masses.some(m=>inside(h,m.x,m.y))
				if(found)cohort.recovered++
				if(beams.length)cohort.beamed++
				if(beams.some(i=>a.beams.foundIds.includes(i)))cohort.knownBeam++
				if(!mass)cohort.withoutMass++
				cohort[mask]++
				if(junctions&&mask==='overlap'){
					profile.overlap.total++
					if(found)profile.overlap.recovered++
					if(beams.length)profile.overlap.beamed++
					if(!mass)profile.overlap.withoutMass++
				}
				cases.push({head:h.id,stem:n.id,beams,found,mask,mass})
			}
			if(notes.some(h=>oldHeads.has(h.id)))profile.missingStemOnly++
			else profile.missingBoth++
		}
		if(n.cls==='beam'&&!a.beams.foundIds.includes(n.id)){
			if(notes.length===1)profile.singleBeam++
			const matches=notes.filter(h=>oldHeads.has(h.id)&&h.out.some(i=>x.stemIds.includes(i)))
			if(matches.length>=2)profile.beamWithAnchors++
		}
		if(/^notehead(Full|Half|Whole)$/.test(n.cls)&&!oldHeads.has(n.id)&&n.out.some(i=>byId.get(i).cls==='stem'&&byId.get(i).in.some(h=>oldHeads.has(h))))profile.chord++
	}
	const heads=[],extensions=[],corrections=[]
	const stems=diff(y.stemIds,x.stemIds),beams=diff(b.beams.foundIds,a.beams.foundIds)
	const hs=diff(b.headStem.foundIds,a.headStem.foundIds),sb=diff(b.stemBeam.foundIds,a.stemBeam.foundIds)
	for(const change of changes){
		if(change.terminal){
			const {stem,beam}=change.terminal
			const id=new Map(y.stems).get(stem),bars=new Map(y.beams).get(beam)
			assert(x.stemIds.includes(id)&&bars?.length===1&&sb.includes(id+':'+bars[0]))
			const groups=next.relations.beamGroups.filter(g=>g.includes(stem))
			assert.equal(groups.length,1)
			assert(next.relations.beams.find(b=>b.id===beam).stems.every(i=>groups[0].includes(i)))
			continue
		}
		if(cross&&change.source==='merged'&&x.stemIds.includes(new Map(x.stems).get(change.id))){
			const truth=new Map(y.heads).get(change.head),st=new Map(y.stems).get(change.id)
			assert(!oldHeads.has(truth)&&inside(byId.get(truth),...change.xy)&&hs.includes(truth+':'+st))
			corrections.push({...change,truth,stem:st})
			continue
		}
		if(cross&&change.relink){
			const c=change.relink,truth=new Map(x.heads).get(c.head),st=new Map(x.stems).get(c.id)
			assert(x.stemIds.includes(st)&&oldHeads.has(truth)&&hs.includes(truth+':'+st))
			corrections.push({existingHead:c.head,truth,stem:st})
		}
		if(cross&&change.correction){
			const c=change.correction,truth=new Map(y.heads).get(c.head)
			const st=new Map(x.stems).get(c.id)
			assert(x.stemIds.includes(st)&&new Map(y.stems).get(c.id)===st)
			assert(!oldHeads.has(truth)&&inside(byId.get(truth),...c.xy))
			assert(hs.includes(truth+':'+st))
			corrections.push({...c,truth,stem:st})
		}
		if(cross&&change.existingHead!==undefined){
			const truth=new Map(x.heads).get(change.existingHead),st=new Map(y.stems).get(change.id)
			assert(oldHeads.has(truth)&&stems.includes(st)&&hs.includes(truth+':'+st))
			corrections.push({existingHead:change.existingHead,truth,stem:st})
		}
		let z=change
		if(pairs&&z.head!==undefined)z={...z,mid:z.xy}
		if(z.head!==undefined){
			const truth=new Map(y.heads).get(z.head),n=byId.get(truth)
			assert(n&&inside(n,...z.mid),page+' missed exact head mask')
			assert(!oldHeads.has(truth))
			assert(hs.includes(truth+':'+new Map(y.stems).get(z.id)))
			heads.push({...z,truth})
		}
		if(loops&&z.head!==undefined){
			assert(stems.includes(new Map(y.stems).get(z.id)))
			if(extensions.some(t=>t.id===z.id))continue
		}
		if(pairs&&(z.to||(z.head!==undefined&&z.line!==undefined))){
			const {x1,y1,x2,y2}=next.relations.stems.find(s=>s.id===z.id)
			z={...z,previous:z.from,from:[x1,y1],to:[x2,y2]}
		}
		if(z.to){
			const truth=new Map(y.stems).get(z.id),n=byId.get(truth)
			const [u,v]=z.from,dx=z.to[0]-u,dy=z.to[1]-v
			const samples=Math.ceil(Math.hypot(dx,dy))
			let hits=0
			for(let i=1;i<=samples;i++)if(inside(n,u+dx*i/samples,v+dy*i/samples))hits++
			extensions.push({...z,truth,hits,samples})
		}
	}
	assert.equal(b.heads.tpMain-a.heads.tpMain,heads.length+corrections.filter(c=>c.existingHead===undefined).length)
	assert.equal(hs.length,heads.length+corrections.length)
	assert(stems.every(id=>extensions.some(t=>t.truth===id)))
	const beamEvidence=changes.filter(t=>t.beamId!==undefined).map(t=>{
		const lines=cross?next.relations.beams.find(b=>b.id===t.beamId).lineIds:[t.line]
		const pts=lines.flatMap(i=>next.res.lines.find(l=>l.id===i).points)
		return {...t,samples:pts.length,masks:beams.map(id=>[id,pts.filter(q=>inside(byId.get(id),...q)).length])}
	})
	if(loops){
		assert.equal(extensions.length,stems.length)
		for(const id of stems){
			const notes=byId.get(id).in.filter(i=>byId.get(i).cls.startsWith('notehead'))
			if(detached){
				assert(notes.length===1&&byId.get(notes[0]).cls==='noteheadFull')
				const expected=byId.get(notes[0]).out.filter(i=>byId.get(i).cls==='beam')
				assert.deepEqual(sb.filter(k=>k.startsWith(id+':')).sort(),expected.map(i=>id+':'+i).sort())
			}
			const recovered=corrections.find(c=>c.existingHead!==undefined&&c.stem===id)
			assert(notes.length&&notes.every(i=>!oldHeads.has(i)||recovered?.truth===i),page+' not jointly missing')
			assert(notes.every(i=>hs.includes(i+':'+id)),page+' incomplete chord')
		}
		for(const z of beamEvidence){
			const linked=z.masks.filter(([id,hits])=>hits&&z.stems.every(i=>sb.includes(new Map(y.stems).get(i)+':'+id)))
			assert.equal(linked.length,1,page+' beam not confirmed')
		}
	}
	const components=groups?require('./group-audit').audit(byId,cases,base,next,before,after,stems,anchors):undefined
	if(cross)require('./cross-audit').review(components,byId,base,next,changes)
	for(const c of corrections)assert(components.some(g=>g.after.complete&&g.stems.includes(c.stem)&&g.targets.some(i=>stems.includes(i))))
	const beamGroups=incidence?require('./group-audit').beamAudit(byId,base,next,before,after,beams):undefined
	if(incidence){
		assert.equal(beamEvidence.length,beams.length)
		assert.deepEqual(base.relations.heads,next.relations.heads)
		assert.equal(beamEvidence.flatMap(t=>t.stems).length,sb.length)
	}
	report.push({page,beamGroups,corrections:cross?corrections:undefined,components,cases:detached?cases:undefined,heads,stems,extensions,beams,beamEvidence,hs,sb,pending:pairs?changes.filter(z=>z.pending):undefined})
}
if(groups){
	const all=report.flatMap(t=>t.components)
	profile.groups={total:all.length,complete:all.filter(t=>t.after.complete).length,
		targets:all.flatMap(t=>t.targets).length,recovered:all.flatMap(g=>g.targets.filter(i=>g.after.stems.includes(i))).length}
	if(anchors){
		const known=all.filter(g=>g.before.stems.length)
		profile.groups.withAnchor={targets:known.flatMap(g=>g.targets).length,recovered:known.filter(g=>g.after.complete).flatMap(g=>g.targets).length}
		profile.groups.companions=report.flatMap(t=>t.heads).length-profile.groups.recovered
	}
}
console.log({sum,profile})
fs.writeFileSync(root+(incidence?'/incidence.json':staffCycle?'/staff-cycle.json':cross?'/cross.json':term?'/term.json':anchors?'/anchors.json':groups?'/groups.json':junctions?'/junctions.json':detached?'/detached.json':loops?'/loops.json':pairs?'/pairs.json':'/continuity.json'),JSON.stringify({sum,profile,report},null,'\t'))
