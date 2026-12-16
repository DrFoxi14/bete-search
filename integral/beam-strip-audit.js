'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const junction=process.argv.includes('--beam-junction')
const cross=process.argv.includes('--flag-cross')
const bundle=process.argv.includes('--flag-bundle')
const ledger=process.argv.includes('--ledger-pair')
const returning=process.argv.includes('--beam-return')
const bay=returning||process.argv.includes('--beam-bay')
const fork=process.argv.includes('--beam-fork')
const lens=process.argv.includes('--beam-lens')
const stack=process.argv.includes('--ledger-stack')
const stages=stack?['beam-lens','ledger-stack']:lens?['beam-fork','beam-lens']:fork?['rest-turn','beam-fork']:junction?['flag-cross','beam-junction']:cross?['flag-bundle','flag-cross']:bundle?['ledger-pair','flag-bundle']:ledger?['beam-return','ledger-pair']:returning?['beam-bay','beam-return']:bay?['beam-strip','beam-bay']:['beam-border','beam-strip']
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
	const changes=stack?next.r.signals.slice(old.r.signals.length).filter(t=>t.kind==='grindă-ambiguă'):junction?next.r.signals.filter(a=>a.proof?.retire!==undefined&&a.proof?.bridge!==undefined&&a.prior?.flag):cross?next.r.signals.filter(a=>a.proof?.extension?.edges&&a.prior?.flag&&a.proof.parts?.some(p=>p.ledgerLine!==undefined)):bundle?next.r.signals.filter(a=>a.proof?.inner?.path&&a.proof?.outer?.path&&a.prior?.flag):bay?next.r.signals.filter(a=>!!a.proof?.circuit===returning&&a.proof?.stub&&a.proof.heads?.dot!==undefined):next.r.signals.slice(old.r.signals.length)
	const flags=changes.filter(t=>t.prior?.flag).map(t=>t.prior.flag)
	const n=lens?3*changes.length:junction?changes.length:changes.flatMap(a=>a.heads).length-flags.length,nb=stack||fork?0:bay?2*changes.length:changes.flatMap(a=>a.proof.bars).length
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
		if(junction&&k==='heads'){
			const dropped=changes.map(a=>a.proof.retire)
			for(const a of changes){
				const oldHead=x.heads.fp.find(h=>h.id===a.proof.retire)
				assert.equal(oldHead?.src,'beam')
				const short=next.r.beams.find(b=>b.lineId===a.proof.short)
				assert.deepEqual(new Map(next.trace.beams).get(short.id),[oldHead.gt])
				assert(!next.r.heads.some(h=>h.id===oldHead.id))
				assert(!next.r.links.headStem.some(t=>t.headId===oldHead.id))
				assert(!next.r.signals.some(t=>t.heads?.includes(oldHead.id)))
			}
			assert.deepEqual(y.heads.fp,x.heads.fp.filter(h=>!dropped.includes(h.id)))
		}else assert.deepEqual(y[k].fp,x[k].fp)
	}
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','bars','ledgers','flags','dots','coreFP','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['staves','columns','systems','keyFragments','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	for(const k of ['symbols','accidentalEvidence','accidentalHead']){
		const a=old.r[k]||old.r.links[k],b=next.r[k]||next.r.links[k]
		assert.deepEqual(b.slice(0,a.length),a)
		assert.equal(b.length,a.length+(returning?changes.length:0))
	}
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		assert.equal(y[k].unverifiable,x[k].unverifiable-(junction&&k==='headStem'?n:0))
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	assert.equal(y.heads.tpMain,x.heads.tpMain+n)
	assert.equal(y.heads.fp.length,x.heads.fp.length-(junction?n:0))
	assert.equal(y.stems.found,x.stems.found+(lens?changes.length:n))
	for(const i of x.beams.foundIds)assert(y.beams.foundIds.includes(i))
	assert.equal(y.beams.idsr,x.beams.idsr+nb)
	assert.equal(y.beams.tp,x.beams.tp+nb)
	assert.equal(new Set(next.trace.beams.flatMap(t=>t[1])).size,new Set(old.trace.beams.flatMap(t=>t[1])).size+nb)
	assert.equal(y.headStem.recalled,x.headStem.recalled+n)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+(stack?changes.flatMap(a=>a.proof.paths).length:lens?8*changes.length:fork?n:bay?3*changes.length:changes.flatMap(a=>a.proof.bars.flatMap(b=>b.members)).length))
	for(const flag of flags)assert(old.r.signals.some(t=>JSON.stringify(t)===JSON.stringify(flag)))
	assert.deepEqual(y.flags.foundIds,x.flags.foundIds)
	for(const k of ['tp','found','levelOk','stemOk'])assert.equal(y.flags[k],x.flags[k])
	assert.equal(y.flags.fp,x.flags.fp-flags.length)
	assert.equal(y.flags.hyp,x.flags.hyp-flags.length)
	for(const i of x.dots.foundIds)assert(y.dots.foundIds.includes(i))
	for(const k of ['tp','found','hyp'])assert.equal(y.dots[k],x.dots[k]+(bay?changes.length:0))
	assert.equal(y.dots.fp,x.dots.fp)
	assert.deepEqual(x.bars,y.bars)
	const added=next.r.unexplained.slice(old.r.unexplained.length)
	const expected=old.r.unexplained.slice()
	if(junction)for(const {proof:c} of changes)for(const [i,t] of expected.entries())if(t.touches?.heads?.includes(c.retire))
		expected[i]={...t,touches:{...t.touches,heads:t.touches.heads.filter(h=>h!==c.retire)}}
	if(stack)for(const {proof:c,heads} of changes)for(const edge of c.ledgers){
		const i=expected.findIndex(t=>t.kind==='trăsătură'&&t.edges?.length===1&&t.edges[0]===edge)
		assert(i>=0&&!expected[i].class)
		expected[i]={...expected[i],class:'linie-suplimentară',ledgerHeads:heads,staves:[c.staff],hypothesis:true}
	}
	if(cross)for(const {proof:c,heads} of changes){
		const [p]=c.parts
		const i=expected.findIndex(t=>t.kind==='trăsătură'&&t.id===p.ledger)
		assert(i>=0&&!expected[i].class)
		expected[i]={...expected[i],class:'linie-suplimentară',ledgerHeads:[heads[0]],staves:[c.staff],hypothesis:true}
	}
	assert.deepEqual(next.r.unexplained.slice(0,expected.length),expected)
	if(stack||cross){
		const delta=stack?changes.flatMap(t=>t.proof.ledgers).length:n
		assert.equal(added.length,0)
		assert.equal(y.ledgers.tp,x.ledgers.tp+delta)
		assert.equal(y.ledgers.found,x.ledgers.found+delta)
		assert.deepEqual(y.ledgers.fp,x.ledgers.fp)
	}else if(ledger){
		assert.equal(added.length,changes.flatMap(a=>a.proof.ledgers.flat()).length)
		assert.equal(y.ledgers.tp,x.ledgers.tp+added.length)
		assert.equal(y.ledgers.found,x.ledgers.found+added.length)
		assert.deepEqual(y.ledgers.fp,x.ledgers.fp)
	}else{
		assert.equal(added.length,0)
		assert.deepEqual(x.ledgers,y.ledgers)
	}
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	for(const [stage,e] of [['beforeTotals',x],['afterTotals',y]]){
		const sum=counts[stage]??={}
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,stems:e.stems.found,beams:e.beams.found,
			falseHeads:e.heads.fp.length,falseStems:e.stems.fp.length,falseBeams:e.beams.fp.length,
			dots:e.dots.found,falseDots:e.dots.fp,flags:e.flags.found,falseFlags:e.flags.fp,
			ledgers:e.ledgers.found,falseLedgers:e.ledgers.fp.length,wrongCounts:e.stemBeam.beamCount.wrong,headStem:e.headStem.recalled,stemBeam:e.stemBeam.recalled})){
			sum[k]=(sum[k]||0)+v
		}
	}
	for(const {proof:c,heads,stems,kind} of changes){
		assert.equal(kind,'grindă-ambiguă')
		assert.equal(y.beams.found,x.beams.found+nb)
		const staff=y.clefTruth.find(t=>t.staff===c.staff)
		assert(staff?.strict)
		const refs=heads.map((id,i)=>{
			const h=next.r.heads.find(h=>h.id===id)
			const ref=byId.get(new Map(next.trace.heads).get(id))
			assert(inside(ref,[h.x,h.y])&&ref.out.includes(staff.gt))
			assert(ref.out.includes(new Map(next.trace.stems).get(stems[i])))
			assert.equal(h.duration,null)
			if((!lens||stems[i]!==c.peers[1])&&id!==c.heads?.existing&&stems[i]!==c.anchor&&(!junction||stems[i]!==c.peer))assert.equal(h.hollow,undefined)
			return ref.id
		})
		const samples=[]
		function record(line,id){
			const pts=next.input.res.lines.find(v=>v.id===line).points
			const hits=pts.filter(p=>inside(byId.get(id),p)).length
			samples.push({id,hits,total:pts.length})
			return hits===pts.length
		}
		if(stack){
			const stem=new Map(next.trace.stems).get(stems[0])
			const bars=c.beams.flatMap(i=>new Map(next.trace.beams).get(i))
			const edges=new Map(next.input.res.graph.edges.map(e=>[e.id,e]))
			assert.equal(new Set(bars).size,c.paths.length)
			assert(bars.every(id=>byId.get(refs[0]).out.includes(id)&&y.stemBeam.foundIds.includes(stem+':'+id)))
			assert.equal(next.r.links.headStem.find(t=>t.headId===heads[0]).contact,'detached')
			record(c.line,stem)
			assert(samples[0].hits>0)
			const ledgers=c.ledgers.map(i=>{
				const pts=edges.get(i).points
				const matches=nodes.filter(t=>t.cls==='legerLine'&&pts.every(p=>inside(t,p)))
				assert.equal(matches.length,1)
				assert(byId.get(refs[0]).out.includes(matches[0].id))
				return matches[0].id
			})
			assert.equal(new Set(ledgers).size,ledgers.length)
			const paths=c.paths.map(path=>{
				const pts=path.flatMap(i=>edges.get(i).points)
				const hits=bars.map(id=>pts.filter(p=>inside(byId.get(id),p)).length)
				assert(hits.some(n=>n>0))
				return {path,hits,total:pts.length}
			})
			assert(bars.every((id,i)=>paths.some(t=>t.hits[i]>0)))
			report.push({page,refs,samples,bars,paths,ledgers})
			continue
		}
		if(lens){
			const group=groups.find(g=>g.heads.includes(refs[0]))
			assert(!status(group,old.r,old).complete&&status(group,next.r,next).complete)
			assert.equal(group.hs.length,4)
			assert.equal(group.sb.length,8)
			const bars=c.bars.map(t=>{
				const beam=next.r.beams.find(b=>b.lineId===t.line)
				const [id]=new Map(next.trace.beams).get(beam.id)
				assert(group.beams.includes(id))
				record(t.line,id)
				return id
			})
			const graph=next.input.res.graph
			const edges=c.bars.flatMap((bar,i)=>bar.edges.map(edge=>{
				const pts=graph.edges.find(e=>e.id===edge).points
				const [hits,other]=[bars[i],bars[1-i]].map(id=>pts.filter(p=>inside(byId.get(id),p)).length)
				return {beam:bars[i],edge,hits,other,total:pts.length}
			}))
			const unresolved=edges.filter(t=>!t.hits||t.other).map(t=>t.edge)
			assert(record(c.line,new Map(next.trace.stems).get(stems[1])))
			record(c.head,refs[1])
			assert(samples.every(t=>t.hits>0))
			report.push({page,refs,samples,bars,edges,unresolved,complete:true})
			continue
		}
		if(fork){
			const stem=new Map(next.trace.stems).get(stems[0])
			const bars=new Map(next.trace.beams).get(c.beam)
			assert(y.headStem.foundIds.includes(refs[0]+':'+stem))
			assert(bars.some(i=>y.stemBeam.foundIds.includes(stem+':'+i)&&byId.get(refs[0]).out.includes(i)))
			assert(record(c.line,stem))
			assert(samples[0].total>0)
			const group=groups.find(g=>g.heads.includes(refs[0]))
			assert(!status(group,old.r,old).complete)
			const complete=status(group,next.r,next).complete
			assert(complete)
			report.push({page,refs,samples,bars,complete})
			continue
		}
		if(junction){
			record(c.head,refs[1])
			record(c.line,new Map(next.trace.stems).get(stems[1]))
			assert(samples.every(t=>t.hits>0))
			assert.equal(next.r.links.headStem.find(t=>t.headId===heads[1]).contact,'detached')
		}
		if(bay){
			const m=next.input.res.graph.masses.find(t=>t.id===c.heads.dot)
			const dots=nodes.filter(t=>t.cls==='augmentationDot'&&inside(t,[m.x,m.y]))
			assert.equal(dots.length,1)
			const [dot]=dots
			assert(byId.get(refs[0]).out.includes(dot.id)&&dot.in.includes(refs[0]))
			assert(y.dots.foundIds.includes(dot.id)&&!x.dots.foundIds.includes(dot.id))
			const sig=next.r.signals.find(t=>t.kind==='punct-ambiguu'&&t.heads.includes(heads[0]))
			assert.deepEqual(sig.items,[{kind:'masă',id:m.id}])
			record(c.line,new Map(next.trace.stems).get(stems[0]))
		}
		if(returning){
			assert(record(c.heads.head,refs[1]))
			assert(record(c.peer,new Map(next.trace.stems).get(stems[1])))
			const link=next.r.links.accidentalHead.find(t=>t.head===heads[1])
			const sign=next.r.symbols.find(s=>s.id===link.symbol)
			assert(sign.hypothesis&&sign.kind==='becar'&&sign.staff===c.staff)
			const pts=next.input.res.graph.edges.filter(e=>sign.edges.includes(e.id)).flatMap(e=>e.points)
			const signs=nodes.filter(t=>t.cls.startsWith('accidental')&&pts.some(p=>inside(t,p)))
			assert.equal(signs.length,1)
			const [mark]=signs
			assert.equal(mark.cls,'accidentalNatural')
			assert(mark.in.includes(refs[1])&&byId.get(refs[1]).out.includes(mark.id))
			samples.push({id:mark.id,hits:pts.filter(p=>inside(mark,p)).length,total:pts.length})
		}
		for(const [i,p] of (c.parts||[]).entries()){
			if(p.mass===undefined){
				const complete=record(p.head,refs[i])
				if(!bundle||c.fused)assert(complete)
				else assert(samples.at(-1).hits>0)
			}
			else{
				const m=next.input.res.graph.masses.find(m=>m.id===p.mass)
				const pts=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,j)=>[a+j,y]))
				samples.push({id:refs[i],hits:pts.filter(pt=>inside(byId.get(refs[i]),pt)).length,total:pts.length})
			}
			const fullStem=record(p.line,new Map(next.trace.stems).get(stems[i]))
			if(c.fused||cross)assert(fullStem)
			if(cross){
				const pts=next.input.res.lines.find(v=>v.id===p.ledgerLine).points
				const matches=nodes.filter(t=>t.cls==='legerLine'&&pts.every(pt=>inside(t,pt)))
				assert.equal(matches.length,1)
				assert(byId.get(refs[i]).out.includes(matches[0].id)&&matches[0].in.includes(refs[i]))
				record(p.ledgerLine,matches[0].id)
			}
			assert.equal(next.r.links.headStem.find(t=>t.headId===heads[i]).contact,'detached')
		}
		const bars=bay?[{line:c.main,members:[0,1],detached:c.detached?0:undefined},{line:c.stub.line,members:[1]}]:c.bars
		for(const bar of bars){
			const group=groups.find(g=>bar.members.every(i=>g.heads.includes(refs[i])))
			assert(group&&!status(group,old.r,old).complete)
			const after=status(group,next.r,next)
			if(cross){
				assert(!after.complete)
				assert.equal(after.beams.length,group.beams.length)
				assert.equal(after.hs.length,group.hs.length)
				assert.equal(after.sb.length,group.sb.length-1)
			}else for(const k of ['heads','stems','beams','hs','sb'])assert.equal(after[k].length,group[k].length)
			if(cross){
				assert.equal(bar.members.length,2)
			}else if(bundle){
				assert.equal(after.complete,!c.parts.some(p=>p.open))
				for(const [i,p] of c.parts.entries())if(p.open){
					const s=next.r.stems.find(t=>t.id===stems[i])
					assert.equal(s.beamCount,null)
					assert.deepEqual(s.alternatives.map(t=>t.beamCount),[1,2])
					assert.equal(s.beams.length,1)
				}
			}else assert(after.complete)
			const b=next.r.beams.find(b=>b.lineId===bar.line)
			const [id]=new Map(next.trace.beams).get(b.id)
			assert(group.beams.includes(id))
			const allInside=record(bar.line,id)
			if(junction){
				const pts=next.input.res.graph.edges.filter(e=>b.edges.includes(e.id)).flatMap(e=>e.points)
				const hits=pts.filter(p=>inside(byId.get(id),p)).length
				assert(hits>0&&samples.at(-1).hits>0&&(allInside||hits===pts.length))
				Object.assign(samples.at(-1),{edgeHits:hits,edgeSamples:pts.length})
			}else if(cross){
				assert(allInside&&b.open)
				assert.deepEqual(b.lineIds,[bar.line,c.extension.line])
				const pts=next.input.res.graph.edges.filter(e=>b.edges.includes(e.id)).flatMap(e=>e.points)
				assert(pts.length&&pts.every(p=>inside(byId.get(id),p)))
				samples.at(-1).jointSamples=pts.length
				record(c.extension.line,id)
			}else if(returning&&bar.line===c.main){
				const pts=next.input.res.graph.edges.find(e=>e.id===c.mainEdge).points
				assert(pts.length&&pts.every(p=>inside(byId.get(id),p)))
				samples.at(-1).jointSamples=pts.length
			}else if(bundle){
				const rail=[c.inner,c.outer].find(t=>t.line===bar.line)
				const g=next.input.res.graph
				assert.deepEqual(b.edges,rail.edges)
				if(c.fused)assert(allInside)
				else assert(rail.path.every(i=>inside(byId.get(id),[g.nodes[i].x,g.nodes[i].y])))
				const pts=g.edges.filter(e=>b.edges.includes(e.id)).flatMap(e=>e.points)
				const hits=pts.filter(p=>inside(byId.get(id),p)).length
				assert(pts.length&&(allInside||hits===pts.length))
				Object.assign(samples.at(-1),{edgeHits:hits,edgeSamples:pts.length})
			}else assert(allInside)
			for(const i of bar.members){
				const link=next.r.links.beamStem.find(t=>t.stemId===stems[i]&&t.beamId===b.id)
				assert.equal(link.contact,i===bar.detached?'detached':'joint')
			}
		}
		const ledgerIds=[]
		if(ledger)for(const item of added.filter(t=>heads.includes(t.ledgerHeads[0]))){
			const owner=refs[heads.indexOf(item.ledgerHeads[0])]
			const pts=next.input.res.graph.edges.filter(e=>item.edges.includes(e.id)).flatMap(e=>e.points)
			const marks=nodes.filter(t=>t.cls==='legerLine'&&pts.some(p=>inside(t,p)))
			assert.equal(marks.length,1)
			const [mark]=marks
			assert(mark.in.includes(owner)&&byId.get(owner).out.includes(mark.id))
			assert(pts.every(p=>inside(mark,p)))
			assert(!ledgerIds.includes(mark.id))
			ledgerIds.push(mark.id)
		}
		report.push({page,refs,samples,bars,ledgerIds})
	}
}
fs.writeFileSync(root+stages[1]+'.json',JSON.stringify({counts,report},null,2))
console.log(counts)
