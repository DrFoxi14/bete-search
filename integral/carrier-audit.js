'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const totals=[{},{}],report=[]
const ids=a=>[...a].sort((a,b)=>a-b)
const same=(a,b)=>assert.deepEqual(ids(a),ids(b))
for(const page of pages){
	const [old,next]=['integral-partition','integral-carrier'].map((name,i)=>{
		const dir=root+name,trace={},e=evalPage(page,dir,trace)
		const measures={heads:e.heads.tpMain,stems:e.stems.found,duplicates:e.stems.dup,beams:e.beams.found,hs:e.headStem.recalled,sb:e.stemBeam.recalled,
			fpHeads:e.heads.fp.length,fpStems:e.stems.fp.length,fpBeams:e.beams.fp.length,wrongHS:e.headStem.wrong,wrongSB:e.stemBeam.wrong,
			exact:e.stemBeam.beamCount.exact,ambiguous:e.stemBeam.beamCount.ambiguousWithTruth,wrongCounts:e.stemBeam.beamCount.wrong}
		for(const [k,v] of Object.entries(measures))totals[i][k]=(totals[i][k]||0)+v
		return {...read(dir+'/'+page),trace,e}
	})
	const changes=read(root+'integral-carrier/'+page+'.changes')
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(n=>({head:n.id}))
	const components=connected(byId,targets)
	const improved=[]
	for(const c of components){
		const before=status(c,old.relations,old).complete,after=status(c,next.relations,next).complete
		for(const [i,v] of [before,after].entries())totals[i].complete=(totals[i].complete||0)+Number(v)
		assert(!before||after,page+' lost component '+c.heads)
		if(!before&&after)improved.push(c.heads)
	}
	for(const key of ['brain','res'])assert.deepEqual(next[key],old[key])
	for(const k of ['L4','staves','bars','flags','dots','ledgers','clefTruth'])assert.deepEqual(next.e[k],old.e[k],page+' '+k)
	assert.deepEqual(old.trace.heads,next.trace.heads)
	same(old.trace.stemIds,next.trace.stemIds)
	for(const k of ['beams','headStem','stemBeam'])assert(old.e[k].foundIds.every(i=>next.e[k].foundIds.includes(i)))
	for(const k of ['headStem','stemBeam'])for(const j of ['wrong','unverifiable'])assert(next.e[k][j]<=old.e[k][j])
	for(const k of ['heads','stems','beams']){
		const retired=k==='heads'?changes.flatMap(c=>c.retired):k==='beams'?changes.map(c=>c.beam):[]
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
	report.push({page,improved,changes:changes.map(({previous,...proof})=>proof)})
}
console.log(totals)
fs.writeFileSync(root+'carrier.json',JSON.stringify({totals,report},null,'\t'))
