'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('flat-prefix')
const root='data/int-results/',report=[]
const totals={pages:pages.length,fragments:0,[name.startsWith('sharp-')?'sharps':'flats']:0,heads:0,stems:0,links:0,flags:0,falseHeads:0,falseStems:0}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const refs=nodes.filter(t=>t.cls.startsWith('accidental'))
	const {r}=next,{graph:g}=next.input.res
	const a=old.e,b=next.e
	const fragments=r=>r.signals.filter(t=>t.kind==='fragment-de-armură')
	const changes=fragments(r).slice(fragments(old.r).length)
	if(name==='flat-pair')assert.deepEqual(next.e,old.e)
	const seen=new Set(),heads=[],stems=[]
	let links=0
	for(const t of changes.reverse()){
		const {proof:c,before}=t,key=r.keyFragments.pop()
		assert.deepEqual(r.signals.pop(),t)
		assert(key.hypothesis&&key.complete===null&&key.key===null&&key.peers.length)
		assert.equal(key.staff,c.staff)
		const matches=[]
		for(const {symbol} of key.members.slice().reverse()){
			const mark=r.symbols.pop()
			assert(mark.hypothesis&&mark.kind===(name.startsWith('sharp-')?'diez':'bemol')&&mark.id===symbol)
			const samples=mark.edges.flatMap(i=>g.edges.find(e=>e.id===i).points)
			const overlap=(n,points=samples)=>points.filter(([x,y])=>{
				const u=Math.round(x)-n.left,v=Math.round(y)-n.top
				return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
			}).length
			const options=refs.filter(n=>overlap(n)>0)
			assert.equal(options.length,1)
			const [ref]=options
			assert.equal(ref.cls,name.startsWith('sharp-')?'accidentalSharp':'accidentalFlat')
			assert(!seen.has(ref.id))
			seen.add(ref.id)
			const signatures=ref.in.filter(i=>byId.get(i).cls==='keySignature'&&byId.get(i).out.includes(ref.id))
			assert.equal(signatures.length,1)
			const match={ref:ref.id,key:signatures[0],hits:overlap(ref),samples:samples.length}
			if(name==='sharp-ports'){
				match.cores=mark.masses.map(i=>{
					const pixels=g.masses[i].runs.flatMap(([y,x,z])=>Array.from({length:z-x+1},(_,j)=>[x+j,y]))
					assert.deepEqual(refs.filter(n=>overlap(n,pixels)).map(t=>t.id),[ref.id])
					return {id:i,hits:overlap(ref,pixels),samples:pixels.length}
				})
			}
			matches.unshift(match)
		}
		assert.equal(new Set(matches.map(m=>m.key)).size,1)
		for(const i of c.heads)assert(a.heads.fp.some(q=>q.id===i&&matches.some(m=>m.ref===q.gt)))
		for(const i of c.stems)assert(a.stems.fp.some(q=>q.id===i&&matches.some(m=>m.ref===q.gt)))
		assert(!r.links.headStem.some(q=>c.stems.includes(q.stemId)||c.heads.includes(q.headId)))
		assert(!r.signals.some(q=>q.stems?.some(i=>c.stems.includes(i))||q.heads?.some(i=>c.heads.includes(i))))
		for(const [k,{entries,remove}] of Object.entries(before)){
			const list=r.links[k]||r[k]
			for(const [i,v] of entries)if(remove)list.splice(i,0,v)
			else list[i]=v
		}
		report.push({page,staff:c.staff,matches})
		heads.push(...c.heads)
		stems.push(...c.stems)
		links+=before.headStem.entries.length
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.trace,old.trace)
	for(const [k,ids] of [['heads',heads],['stems',stems]])assert.deepEqual(b[k],{...a[k],idsr:a[k].idsr-ids.length,fp:a[k].fp.filter(q=>!ids.includes(q.id))})
	assert.deepEqual(b.headStem,{...a.headStem,idsr:a.headStem.idsr-links,unverifiable:a.headStem.unverifiable-links})
	assert.deepEqual(b.flags.foundIds,a.flags.foundIds)
	assert(b.flags.fp<=a.flags.fp&&b.flags.tp===a.flags.tp)
	for(const k of Object.keys(a))if(!['heads','stems','headStem','flags','cond','coreFP','cannib'].includes(k))assert.deepEqual(a[k],b[k])
	totals.fragments+=changes.length
	totals[name.startsWith('sharp-')?'sharps':'flats']+=seen.size
	totals.heads+=heads.length
	totals.stems+=stems.length
	totals.links+=links
	totals.flags+=a.flags.fp-b.flags.fp
	totals.falseHeads+=b.heads.fp.length
	totals.falseStems+=b.stems.fp.length
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({totals,report},null,2))
console.log(totals)
