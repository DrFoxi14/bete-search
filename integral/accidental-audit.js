'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const root='data/int-results/'
const counts={truth:{},verified:{},newNaturals:0,links:0,linkedByClass:{},keySigns:0,available:0,missing:0,fullyInside:0}
const report=[]
function add(obj,k){obj[k]=(obj[k]||0)+1}
function inside(n,x,y){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
for(const page of pages){
	const [old,next]=['return','accidental'].map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))}
	})
	assert.deepEqual(next.trace,old.trace)
	assert.deepEqual(next.e,old.e)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=nodes.filter(n=>n.cls.startsWith('accidental'))
	for(const m of marks)add(counts.truth,m.cls)
	const {relations:r,res:{graph:g}}=next.input
	const mapped=new Map(next.trace.heads),accepted=new Map(),symbols=[],links=[]
	const {accidentalEvidence,...prior}=r
	const {accidentalHead,...rest}=prior.links
	prior.links=rest
	const restored=prior.symbols.slice()
	for(const t of accidentalEvidence){
		const i=restored.findIndex(s=>s.id===t.symbol),s=restored[i]
		assert.deepEqual(t.prior,old.input.relations.symbols[i])
		assert.equal(s.kind,t.kind)
		assert.equal(s.staff,t.staff)
		assert.deepEqual(s.edges,t.prior.edges)
		restored[i]=t.prior
		const pts=g.edges.filter(e=>s.edges.includes(e.id)).flatMap(e=>e.points)
		const hits=marks.filter(n=>pts.some(([x,y])=>inside(n,x,y)))
		assert.equal(hits.length,1,page+' competing or absent mask '+t.symbol)
		const [n]=hits
		assert(![...accepted.values()].includes(n.id))
		assert(t.roots.every(v=>inside(n,g.nodes[v].x,g.nodes[v].y)))
		assert.equal(n.cls,t.kind==='becar'?'accidentalNatural':'accidentalSharp')
		accepted.set(s.id,n.id)
		add(counts.verified,n.cls)
		if(t.kind==='becar'){
			assert.equal(t.prior.kind,'becar-sau-diez')
			counts.newNaturals++
		}else assert.equal(t.prior.kind,'diez')
		if(n.in.some(i=>byId.get(i).cls==='keySignature'))counts.keySigns++
		else if(n.in.some(i=>[...mapped.values()].includes(i)))counts.available++
		else counts.missing++
		const matched=pts.filter(([x,y])=>inside(n,x,y)).length
		if(matched===pts.length)counts.fullyInside++
		symbols.push({symbol:s.id,truth:n.id,kind:s.kind,samples:pts.length,matched})
	}
	prior.symbols=restored
	assert.deepEqual({...next.input,relations:prior},old.input)
	for(const t of accidentalHead){
		const id=accepted.get(t.symbol),h=mapped.get(t.head)
		const n=byId.get(id)
		assert(t.hypothesis&&n&&h!==undefined)
		assert(!links.some(l=>l.symbol===t.symbol||l.head===t.head))
		assert(!n.in.some(i=>byId.get(i).cls==='keySignature'))
		assert(n.in.includes(h)&&byId.get(h).out.includes(id))
		assert(byId.get(h).cls.startsWith('notehead'))
		add(counts.linkedByClass,n.cls)
		counts.links++
		links.push({symbol:t.symbol,head:t.head,truth:[id,h]})
	}
	report.push({page,symbols,links})
}
console.log(counts)
assert(counts.newNaturals&&counts.links)
fs.writeFileSync(root+'accidental.json',JSON.stringify({counts,report},null,'\t'))
