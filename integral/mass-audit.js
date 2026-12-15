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
for(const page of pages){
	const [old,next]=['staff-loop','mass'].map((name,i)=>{
		const dir=root+'integral-'+name,trace={},e=evalPage(page,dir,trace)
		const measures={heads:e.heads.tpMain,fpHeads:e.heads.fp.length,hs:e.headStem.recalled,wrongHS:e.headStem.wrong,
			unverifiedHS:e.headStem.unverifiable,stems:e.stems.found,beams:e.beams.found,sb:e.stemBeam.recalled,wrongSB:e.stemBeam.wrong}
		for(const [k,v] of Object.entries(measures))totals[i][k]=(totals[i][k]||0)+v
		return {...read(dir+'/'+page),trace,e}
	})
	const changes=read(root+'integral-mass/'+page+'.changes')
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(n=>({head:n.id}))
	const components=connected(byId,targets),improved=[]
	for(const c of components){
		const before=status(c,old.relations,old).complete,after=status(c,next.relations,next).complete
		for(const [i,v] of [before,after].entries())totals[i].complete=(totals[i].complete||0)+Number(v)
		assert(!before||after,page+' lost component '+c.heads)
		if(!before&&after)improved.push(c.heads)
	}
	for(const key of ['brain','res'])assert.deepEqual(next[key],old[key])
	for(const key of ['staves','beamGroups','beams'])assert.deepEqual(next.relations[key],old.relations[key])
	for(const key of ['stems','beams','stemIds'])assert.deepEqual(next.trace[key],old.trace[key])
	for(const k of Object.keys(old.e))if(!['heads','headStem','cond'].includes(k))assert.deepEqual(next.e[k],old.e[k],page+' '+k)
	const r=next.relations,mapped=new Map(old.trace.heads),retired=new Set()
	const known=new Set(r.heads.map(h=>h.id))
	for(const c of changes){
		const pair=c.previous.heads.map(h=>h.id)
		const matched=pair.filter(i=>mapped.has(i)),missing=pair.filter(i=>!mapped.has(i))
		assert.equal(matched.length,1)
		assert.equal(missing.length,1)
		const id=mapped.get(matched[0]),n=byId.get(id)
		assert.equal(n.cls,'noteheadFull')
		assert(n.out.includes(new Map(next.trace.stems).get(c.stem)))
		assert(old.e.heads.fp.some(v=>v.id===missing[0]&&v.src==='dublură:'+n.cls))
		retired.add(missing[0])
		mapped.delete(matched[0])
		mapped.set(c.head,id)
		const h=r.heads.find(v=>v.id===c.head),s=r.stems.find(v=>v.id===c.stem)
		const x=Math.round(h.x)-n.left,y=Math.round(h.y)-n.top
		assert(x>=0&&x<n.w&&y>=0&&y<n.h&&n.mask[x+y*n.w])
		assert.equal(h.duration,null)
		assert.deepEqual(h.stems,[s.id])
		assert.deepEqual(s.heads,[h.id])
		assert.deepEqual(r.links.headStem.filter(t=>t.stemId===s.id).map(t=>t.headId),[h.id])
		assert(pair.every(i=>!known.has(i)&&!r.links.headStem.some(t=>t.headId===i)&&
			!r.signals.some(t=>t.heads?.includes(i))&&![r.unexplained,r.disagree,r.residual].some(list=>list.some(t=>t.touches?.heads?.includes(i)))))
		const signal=r.signals.find(t=>t.kind==='cap-sau-acord'&&t.heads.includes(c.head))
		assert.deepEqual(signal.chord,c.previous.heads.map(h=>({...h,duration:null,hypothesis:true})))
		if(s.beams.length)assert(improved.some(ids=>ids.includes(id)))
	}
	assert.deepEqual(new Map(next.trace.heads),mapped)
	assert.deepEqual(next.e.heads,{...old.e.heads,idsr:old.e.heads.idsr-changes.length,fp:old.e.heads.fp.filter(t=>!retired.has(t.id))})
	const hs=old.e.headStem
	assert.deepEqual({...next.e.headStem,foundIds:[...next.e.headStem.foundIds].sort()},
		{...hs,foundIds:[...hs.foundIds].sort(),idsr:hs.idsr-changes.length,unverifiable:hs.unverifiable-changes.length})
	report.push({page,improved,changes:changes.map(({previous,...c})=>c)})
}
console.log(totals)
fs.writeFileSync(root+'mass.json',JSON.stringify({totals,report},null,'\t'))
