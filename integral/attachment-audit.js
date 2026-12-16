'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const turn=process.argv.includes('--rest-turn')
const rest=turn||process.argv.includes('--rest-hook')
const grid=process.argv.includes('--grid-cycle')
const ring=process.argv.includes('--return')
const fork=process.argv.includes('--fork')
const ownership=rest||grid||fork||process.argv.includes('--ownership')
const stage=turn?'rest-turn':rest?'rest-hook':grid?'grid-cycle':ring?'return':fork?'fork':ownership?'ownership':'attachment'
const totals=[{},{}],report=[]
const ids=a=>[...a].sort((a,b)=>a-b)
function same(a,b){
	const expected=ids(b)
	return a.length===b.length&&ids(a).every((v,i)=>v===expected[i])
}
// Non-exclusive diagnostics for components with all objects located.
// The strict group audit remains the only test of completeness.
function diagnose(c,a,{relations:r,trace}){
	const h=new Map(trace.heads),s=new Map(trace.stems),b=new Map(trace.beams)
	const local=r.stems.filter(v=>c.stems.includes(s.get(v.id)))
	const bars=r.beams.filter(v=>b.get(v.id)?.some(j=>c.beams.includes(j)))
	const groups=r.beamGroups.filter(t=>t.some(i=>c.stems.includes(s.get(i))))
	const issues=[]
	if(!same(local.map(v=>s.get(v.id)),c.stems))issues.push('stem-mapping')
	if(groups.length!==1||!same(groups.flat().map(i=>s.get(i)),c.stems))issues.push('boundary')
	if(bars.length!==c.beams.length||bars.some(v=>b.get(v.id).length!==1)||
		!same(bars.flatMap(v=>b.get(v.id)),c.beams))issues.push('beam-mapping')
	if(a.hs.length<c.hs.length||local.some(v=>!same(v.heads.map(i=>h.get(i)),c.hs.filter(t=>t[1]===s.get(v.id)).map(t=>t[0]))))issues.push('head-stem')
	const heads=r.heads.filter(v=>c.heads.includes(h.get(v.id)))
	if(heads.some(v=>{
		const owners=c.hs.filter(t=>t[0]===h.get(v.id)).map(t=>t[1])
		return !same(v.stems.map(i=>s.get(i)),owners)||
			!same(r.links.headStem.filter(t=>t.headId===v.id).map(t=>s.get(t.stemId)),owners)
	}))issues.push('head-owners')
	if(a.sb.length<c.sb.length)issues.push('missing-incidence')
	if(local.some(v=>v.beamCount!==c.sb.filter(t=>t[0]===s.get(v.id)).length))issues.push('count')
	if(local.some(v=>!same(v.beams.map(i=>b.get(i)?.[0]),c.sb.filter(t=>t[0]===s.get(v.id)).map(t=>t[1])))||
		bars.some(v=>!same(v.stems.map(i=>s.get(i)),c.sb.filter(t=>t[1]===b.get(v.id)[0]).map(t=>t[0]))))issues.push('incidence-set')
	if(!issues.length)issues.push('other-structure')
	return {heads:c.heads,issues,stems:local.map(v=>v.id),beams:bars.map(v=>v.id)}
}
for(const page of pages){
	const [old,next]=[turn?'rest-hook':rest?'grid-cycle':grid?'beam-junction':ring?'fork':fork?'ownership':ownership?'attachment':'mass-cut',stage].map(name=>{
		const dir=root+'integral-'+name,trace={},e=evalPage(page,dir,trace)
		return {...read(dir+'/'+page),trace,e}
	})
	const changes=read(root+'integral-'+stage+'/'+page+'.changes')
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const components=connected(byId,nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(n=>({head:n.id})))
	const improved=[],remaining=[],diagnostics=[]
	for(const [i,input] of [old,next].entries()){
		const {relations:r,e}=input,issues={}
		let complete=0,relations=0
		for(const c of components){
			const a=status(c,r,input)
			if(a.complete)complete++
			const missing=['heads','stems','beams'].filter(k=>a[k].length<c[k].length)
			if(!a.complete&&!missing.length){
				relations++
				const detail=diagnose(c,a,input)
				for(const k of detail.issues)issues[k]=(issues[k]||0)+1
				if(i)diagnostics.push(detail)
			}
			if(!i)continue
			const before=status(c,old.relations,old)
			assert(!before.complete||a.complete)
			if(a.complete&&!before.complete)improved.push(c.heads)
			if(!a.complete)remaining.push({heads:c.heads,missing:missing.join('+')||'relations'})
		}
		const counts={heads:e.heads.tpMain,fpHeads:e.heads.fp.length,stems:e.stems.found,fpStems:e.stems.fp.length,
			hs:e.headStem.recalled,wrongHS:e.headStem.wrong,unverifiedHS:e.headStem.unverifiable,complete,relations,sb:e.stemBeam.recalled,wrongSB:e.stemBeam.wrong,unverifiedSB:e.stemBeam.unverifiable,
			exact:e.stemBeam.beamCount.exact,ambiguous:e.stemBeam.beamCount.ambiguousWithTruth,wrong:e.stemBeam.beamCount.wrong,...issues}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
	}
	for(const k of ['brain','res'])assert.deepEqual(next[k],old[k])
	if(ring){
		const details=require('./return-audit').verify(old,next,changes,byId)
		report.push({page,improved,remaining,diagnostics,changes,...details})
		continue
	}
	assert.deepEqual(next.trace,old.trace)
	if(ownership){
		const details=rest?require('./rest-audit').verify(old,next,changes,nodes):grid?require('./grid-audit').verify(old,next,changes,nodes):require('./ownership-audit').verify(old,next,changes)
		report.push({page,improved,remaining,diagnostics,changes,...details})
		continue
	}
	for(const k of Object.keys(old.e))if(!['stemBeam','cond'].includes(k))assert.deepEqual(next.e[k],old.e[k])
	const r=next.relations
	for(const k of Object.keys(old.relations))if(!['stems','beams','beamGroups','links','heads'].includes(k))assert.deepEqual(r[k],old.relations[k])
	const links=[...old.e.stemBeam.foundIds]
	for(const c of changes){
		const st=new Map(next.trace.stems).get(c.stem),bars=new Map(next.trace.beams).get(c.beam)
		assert.equal(bars.length,1)
		const group=components.find(g=>g.stems.includes(st))
		assert(group.sb.some(([i,j])=>i===st&&j===bars[0]))
		assert(improved.includes(group.heads))
		links.push(st+':'+bars[0])
		const stem=r.stems.find(s=>s.id===c.stem)
		assert.equal(stem.beamCount,1)
		assert.deepEqual(stem.beams,[c.beam])
		if(c.before.stem.alternatives?.some(a=>a.beamCount!==undefined))assert(stem.alternatives.some(a=>a.beamCount===0))
		for(const h of c.before.heads)assert.deepEqual(r.heads.find(t=>t.id===h.id),{...h,duration:null})
	}
	assert.deepEqual([...next.e.stemBeam.foundIds].sort(),links.sort())
	for(const k of ['wrong','unverifiable'])assert.equal(next.e.stemBeam[k],old.e.stemBeam[k])
	assert(next.e.stemBeam.beamCount.wrong<=old.e.stemBeam.beamCount.wrong)
	report.push({page,improved,remaining,diagnostics,changes:changes.map(({before,...proof})=>proof)})
}
console.log(totals)
fs.writeFileSync(root+stage+'.json',JSON.stringify({totals,report},null,'\t'))
