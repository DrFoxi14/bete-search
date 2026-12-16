'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const root='data/int-results/',dir=root+(process.argv.includes('--junction')?'pen-junction/':process.argv.includes('--route')?'pen-route/':process.argv.includes('--continuity')?'pen-continuity/':process.argv.includes('--ownership')?'pen-ownership/':'pen-motifs/'),prior=root+'integral-ledger-fragments'
const stats={},extra=[],coverage={}
for(const page of pages){
	const {res}=JSON.parse(fs.readFileSync(prior+'/'+page+'.json','utf8'))
	const {notes,pairs,flags,readings}=JSON.parse(fs.readFileSync(dir+page+'.json','utf8'))
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const old=evalPage(page,prior,{})
	const edges=new Map(res.graph.edges.map(e=>[e.id,e]))
	const heads=nodes.filter(n=>['noteheadFull','noteheadHalf'].includes(n.cls))
	const matches={}
	// Evaluation only. Require a strict head anchor and at least half the
	// samples in the mask of the very object linked to that head.
	function hits(path,object){
		const points=path.edges.flatMap(i=>edges.get(i).points)
		return points.length&&points.filter(([x,y])=>maskAt(object,Math.round(x),Math.round(y))).length*2>=points.length
	}
	function record(kind,keys,known,index){
		if(!stats[kind])stats[kind]={proposals:0,matched:0,distinct:0,additional:0}
		const s=stats[kind]
		s.proposals++
		if(keys.length!==1)return
		s.matched++
		const key=keys[0]
		if(!matches[kind])matches[kind]=new Set()
		if(matches[kind].has(key))return
		matches[kind].add(key)
		s.distinct++
		if(!known.includes(key)){
			s.additional++
			extra.push({page,kind,key,index})
		}
	}
	const owners=notes.map((n,i)=>{
		const hs=heads.filter(h=>maskAt(h,Math.round(n.x),Math.round(n.y)))
		const found=hs.flatMap(h=>h.out.map(id=>byId.get(id)).filter(s=>s.cls==='stem'&&hits(n,s)).map(s=>({h,s})))
		record('headStem',found.map(({h,s})=>h.id+':'+s.id),old.headStem.foundIds,i)
		return found.length===1?found[0]:null
	})
	function marks(t,pattern){
		if(t?.h.cls!=='noteheadFull')return []
		return t.h.out.map(i=>byId.get(i)).filter(n=>pattern.test(n.cls))
	}
	for(const [i,p] of pairs.entries()){
		const [a,b]=p.notes.map(j=>owners[j])
		const ids=marks(a,/^beam$/).filter(n=>marks(b,/^beam$/).includes(n)&&a.s!==b.s&&hits(p,n))
		record('beam',ids.map(n=>n.id),old.beams.foundIds,i)
		const only=p.notes.every(j=>marks(owners[j],/^(beam|flag)/).length===1)
		record('singleBeam',only?ids.map(n=>n.id):[],old.beams.foundIds,i)
	}
	for(const [i,f] of flags.entries()){
		const ids=marks(owners[f.note],/^flag8th/).filter(n=>hits(f,n))
		record('flag8th',ids.map(n=>n.id),old.flags.foundIds,i)
	}
	coverage[page]=Object.fromEntries(Object.entries(matches).map(([k,ids])=>[k,[...ids].sort()]))
	for(const [i,t] of readings.entries()){
		assert.equal(t.duration,null)
		assert(t.conditional)
		for(const j of t.shared)assert(readings[j].shared.includes(i))
	}
}
fs.writeFileSync(dir+'audit.json',JSON.stringify({stats,extra,coverage},null,'\t'))
console.log(stats)
