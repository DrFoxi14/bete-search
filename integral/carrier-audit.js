'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const chordPath=process.argv.includes('--chord-path')
const terminal=process.argv.includes('--terminal')
const shaft=terminal||process.argv.includes('--shaft')
const branches=shaft||process.argv.includes('--branches')
const stage=terminal?'terminal':shaft?'shaft':branches?'branches':chordPath?'chord-path':'carrier'
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const totals=[{},{}],report=[]
const ids=a=>[...a].sort((a,b)=>a-b)
const same=(a,b)=>assert.deepEqual(ids(a),ids(b))
for(const page of pages){
	const [old,next]=[terminal?'integral-span':shaft?'integral-branches':branches?'integral-chord-path':chordPath?'integral-carrier':'integral-partition','integral-'+stage].map((name,i)=>{
		const dir=root+name,trace={},e=evalPage(page,dir,trace)
		const measures={heads:e.heads.tpMain,stems:e.stems.found,duplicates:e.stems.dup,beams:e.beams.found,hs:e.headStem.recalled,sb:e.stemBeam.recalled,
			fpHeads:e.heads.fp.length,fpStems:e.stems.fp.length,fpBeams:e.beams.fp.length,wrongHS:e.headStem.wrong,wrongSB:e.stemBeam.wrong,
			exact:e.stemBeam.beamCount.exact,ambiguous:e.stemBeam.beamCount.ambiguousWithTruth,wrongCounts:e.stemBeam.beamCount.wrong}
		for(const [k,v] of Object.entries(measures))totals[i][k]=(totals[i][k]||0)+v
		return {...read(dir+'/'+page),trace,e}
	})
	const records=read(root+'integral-'+stage+'/'+page+'.changes')
	const changes=branches?[]:chordPath?records.map(c=>({keep:{stem:c.keep},drop:{stem:c.drop},beam:c.retire,retired:[],chord:true})):records
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	// A repeated observation must not count twice as a successful stem.
	const expectedCounts=new Map()
	for(const n of nodes.filter(t=>/^notehead(Full|Half|Whole|FullSmall|HalfSmall)$/.test(t.cls))){
		for(const id of n.out.filter(i=>byId.get(i).cls==='stem')){
			if(!expectedCounts.has(id))expectedCounts.set(id,new Set())
			for(const j of n.out)if(byId.get(j).cls==='beam')expectedCounts.get(id).add(j)
		}
	}
	const distinct=[old,next].map(({trace,relations},i)=>{
		const truth=new Map(trace.stems),exact=new Set(),matched=new Set()
		for(const s of relations.stems){
			const id=truth.get(s.id)
			if(id===undefined)continue
			const count=expectedCounts.get(id)?.size||0
			const options=(s.alternatives||[]).filter(t=>t.source!=='steag'&&t.beamCount!==undefined)
			if(s.beamCount===count&&!options.length)exact.add(id)
			if(s.beamCount===count||options.some(t=>t.beamCount===count))matched.add(id)
		}
		for(const [k,set] of Object.entries({distinctExact:exact,distinctMatched:matched})){
			totals[i][k]=(totals[i][k]||0)+set.size
		}
		return {exact,matched}
	})
	for(const k of ['exact','matched'])for(const id of distinct[0][k])assert(distinct[1][k].has(id),page+' lost count '+id)
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(n=>({head:n.id}))
	const components=connected(byId,targets)
	const improved=[],remaining=[]
	for(const c of components){
		const current=status(c,next.relations,next)
		const before=status(c,old.relations,old).complete,after=current.complete
		if(shaft&&!after){
			const missing=['heads','stems','beams'].filter(k=>current[k].length<c[k].length)
			if(!missing.length)for(const k of ['hs','sb'])if(current[k].length<c[k].length)missing.push(k)
			remaining.push({heads:c.heads,missing:missing.join('+')||'structure'})
		}
		for(const [i,v] of [before,after].entries())totals[i].complete=(totals[i].complete||0)+Number(v)
		assert(!before||after,page+' lost component '+c.heads)
		if(!before&&after)improved.push(c.heads)
	}
	for(const key of ['brain','res'])assert.deepEqual(next[key],old[key])
	for(const k of ['L4','staves','bars','flags','dots','clefTruth'])assert.deepEqual(next.e[k],old.e[k],page+' '+k)
	const {missOwner:was,...priorLedger}=old.e.ledgers
	const {missOwner:now,...currentLedger}=next.e.ledgers
	assert.deepEqual(currentLedger,priorLedger)
	const ledgerShift=(was['grindă']||0)-(now['grindă']||0)
	if(ledgerShift){
		assert(chordPath&&ledgerShift>0&&records.some(c=>c.retire!==undefined))
		const expected={...was,'grindă':was['grindă']-ledgerShift,'fără-proprietar':(was['fără-proprietar']||0)+ledgerShift}
		if(!expected['grindă'])delete expected['grindă']
		assert.deepEqual(now,expected)
	}else assert.deepEqual(now,was)
	const rings=chordPath?records.flatMap(c=>c.rings):[]
	const additions=branches?records.flatMap(c=>c.additions):[]
	const expectedFill=structuredClone(old.e.heads.fillConf)
	const mapped=new Map(next.trace.heads)
	for(const [id,gt] of old.trace.heads)assert.equal(mapped.get(id),gt)
	assert.equal(next.trace.heads.length,old.trace.heads.length+rings.length+additions.length)
	assert.equal(next.e.heads.tpMain,old.e.heads.tpMain+rings.length+additions.length)
	for(const t of rings){
		const n=byId.get(mapped.get(t.newHead)),prior=byId.get(mapped.get(t.head))
		assert.equal(n.cls,'noteheadHalf')
		assert.equal(prior.cls,n.cls)
		for(const [f,v] of [[t.original,prior],[t.added,n]]){
			const face=next.res.graph.faces[f]
			assert(face.x>=v.left&&face.x<v.left+v.w&&face.y>=v.top&&face.y<v.top+v.h)
		}
		const fill=expectedFill[n.cls]??={}
		fill['plin|gol']=(fill['plin|gol']||0)+1
	}
	for(const a of additions){
		const n=byId.get(mapped.get(a.head))
		assert.equal(n.cls,'noteheadFull')
		assert(n.out.includes(new Map(next.trace.stems).get(a.stem)))
		const fill=expectedFill[n.cls]??={}
		fill['plin|gol']=(fill['plin|gol']||0)+1
		const pts=next.res.lines.find(l=>l.id===a.line).points
		assert(pts.length)
		const inside=([x,y])=>{
			const u=Math.round(x)-n.left,v=Math.round(y)-n.top
			return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
		}
		const head=next.relations.heads.find(h=>h.id===a.head)
		assert.equal(head.duration,null)
		assert.equal(head.hollow,undefined)
		assert.deepEqual(head.alternatives,[{fill:'unresolved'}])
		assert.deepEqual(head.stems,[a.stem])
		assert(inside([head.x,head.y]),page+' outside head '+n.id)
		a.samples=pts.length
		a.inside=pts.filter(inside).length
		if(!shaft)assert.equal(a.inside,a.samples)
	}
	assert.deepEqual(next.e.heads.fillConf,expectedFill)
	if(terminal){
		for(const key of ['stems','stemIds','beams'])assert.deepEqual(next.trace[key],old.trace[key])
		for(const key of ['beams','stems','stemBeam'])assert.deepEqual(next.e[key],old.e[key])
		assert.deepEqual(next.relations.staves,old.relations.staves)
		assert.deepEqual(next.e.headStem.foundIds.slice().sort(),old.e.headStem.foundIds.concat(
			additions.map(a=>mapped.get(a.head)+':'+new Map(next.trace.stems).get(a.stem))).sort())
	}
	if(branches){
		const newStems=next.trace.stemIds.filter(i=>!old.trace.stemIds.includes(i))
		const mappedStems=new Map(next.trace.stems)
		assert(old.trace.stemIds.every(i=>next.trace.stemIds.includes(i)))
		assert(newStems.every(i=>records.some(t=>mappedStems.get(t.stem)===i)))
		assert.equal(next.e.headStem.recalled-old.e.headStem.recalled,additions.length)
		for(const t of records){
			const members=next.relations.beams.find(b=>b.id===t.beam).stems
			const prior=old.relations.heads.filter(h=>h.stems.some(i=>members.includes(i))&&h.duration!=null)
			assert.deepEqual(t.previous.durations,prior.map(h=>({head:h.id,duration:h.duration})))
			for(const h of next.relations.heads)if(h.stems.some(i=>members.includes(i)))assert.equal(h.duration,null)
			const group=components.find(c=>c.stems.includes(mappedStems.get(t.stem)))
			assert(group)
			if(terminal){
				const after=status(group,next.relations,next)
				t.complete=after.complete
				for(const a of t.additions){
					const id=mapped.get(a.head),st=mappedStems.get(a.stem)
					assert(after.heads.includes(id)&&after.hs.some(([h,s])=>h===id&&s===st))
					assert(!old.e.headStem.foundIds.includes(id+':'+st))
				}
			}else assert(status(group,next.relations,next).complete)
			assert(!status(group,old.relations,old).complete)
		}
	}else same(old.trace.stemIds,next.trace.stemIds)
	if(chordPath){
		for(const c of records){
			const st=next.relations.stems.find(s=>s.id===c.keep)
			same(st.heads,c.heads)
			assert.equal(st.headContacts.length,c.first.length)
			assert.deepEqual(st.alternatives,c.previous.stems.flatMap(t=>t.alternatives||[]))
			for(const head of c.previous.heads){
				const updated=next.relations.heads.find(t=>t.id===head.id)
				assert.deepEqual(updated.alternatives,head.alternatives)
				assert.equal(updated.staff,head.staff)
				if(!c.rings.some(t=>t.head===head.id))assert.deepEqual(updated,{...head,stems:[c.keep],duration:null})
			}
			if(c.beam!==undefined)assert(next.relations.beams.find(b=>b.id===c.beam).stems.includes(c.keep))
		}
	}
	for(const k of ['beams','headStem','stemBeam'])assert(old.e[k].foundIds.every(i=>next.e[k].foundIds.includes(i)))
	for(const k of ['headStem','stemBeam'])for(const j of ['wrong','unverifiable'])assert(next.e[k][j]<=old.e[k][j])
	for(const k of ['heads','stems','beams']){
		const retired=k==='heads'?changes.flatMap(c=>c.retired):k==='beams'?changes.map(c=>c.beam).filter(i=>i!==undefined):changes.map(c=>c.drop.stem).filter(i=>old.e.stems.fp.some(t=>t.id===i))
		for(const id of retired)assert(old.e[k].fp.some(t=>t.id===id))
		assert.deepEqual(next.e[k].fp,old.e[k].fp.filter(t=>!retired.includes(t.id)))
	}
	const r=next.relations,h=new Map(next.trace.heads),s=new Map(next.trace.stems),b=new Map(next.trace.beams)
	for(const [id,gt] of old.trace.stems){
		const merge=changes.find(c=>c.drop.stem===id)
		assert.equal(s.get(merge?merge.keep.stem:id),gt)
	}
	for(const [id,gt] of old.trace.beams)if(!changes.some(c=>c.beam===id))assert.deepEqual(b.get(id),gt)
	for(const c of changes){
		const drop=c.drop.stem,keep=c.keep.stem
		assert(!r.stems.some(t=>t.id===drop))
		assert(!r.beams.some(t=>t.id===c.beam||t.stems.includes(drop)))
		assert(!r.beamGroups.some(a=>a.includes(drop)))
		assert(!r.signals.some(t=>t.stems?.includes(drop)||t.near?.includes(drop)||t.heads?.some(i=>c.retired.includes(i))))
		assert(!r.unexplained.some(t=>t.touches?.stems?.includes(drop)||t.stemContacts?.some(z=>z.stem===drop)))
		assert(!r.links.headStem.some(t=>t.stemId===drop||c.retired.includes(t.headId)))
		assert(!r.links.beamStem.some(t=>t.stemId===drop||t.beamId===c.beam))
		for(const i of c.members||[keep]){
			const st=r.stems.find(t=>t.id===i)
			const heads=byId.get(s.get(i)).in.filter(j=>byId.get(j).cls.startsWith('notehead'))
			const bars=new Set(heads.flatMap(j=>byId.get(j).out.filter(k=>byId.get(k).cls==='beam')))
			same(st.heads.map(j=>h.get(j)),heads)
			same(st.beams.flatMap(j=>b.get(j)),bars)
			assert.equal(st.beamCount,bars.size)
			same(r.links.headStem.filter(t=>t.stemId===i).map(t=>t.headId),st.heads)
			same(r.links.beamStem.filter(t=>t.stemId===i).map(t=>t.beamId),st.beams)
			for(const j of st.heads){
				const head=r.heads.find(v=>v.id===j)
				assert.equal(head.duration,null)
				assert(head.stems.includes(i))
			}
		}
		if(!c.chord){
			const group=components.find(g=>g.stems.includes(s.get(keep)))
			assert(status(group,r,next).complete)
		}
	}
	report.push({page,improved,...(shaft?{remaining}:{}),ledgerShift,changes:records.map(({previous,...proof})=>proof)})
}
console.log(totals)
fs.writeFileSync(root+stage+'.json',JSON.stringify({totals,report},null,'\t'))
