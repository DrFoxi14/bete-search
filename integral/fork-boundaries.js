'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const sorted=a=>a.sort((a,b)=>a-b)
const ids=es=>sorted(es.map(e=>e.id))

// Preserve both leaves of a terminal fork. Only the junction is
// used in the traversal. Neither leaf is chosen as the continuation.
function trunk(es,incident){
	const loops=es.filter(e=>e.a===e.b),arcs=es.filter(e=>e.a!==e.b)
	const forks=[]
	for(const v of new Set(arcs.flatMap(ends))){
		const sides=arcs.filter(e=>ends(e).includes(v))
		if(sides.length<=2)continue
		const leaves=sides.filter(e=>incident[e.a+e.b-v].length===1)
		if(leaves.length+1!==sides.length)return
		forks.push(...leaves)
	}
	const path=chain(arcs.filter(e=>!forks.includes(e)))
	if(!path||loops.some(e=>!path.includes(e.a)))return
	return {path,forks:ids(forks),loops:ids(loops)}
}
function hooks(ctx,im){
	const {g,r,rows,raw,free}=ctx,{ink,incident,valid}=evidence(ctx,im)
	const out=[]
	const occupied=new Set([...r.barlines,...r.stems,...r.beams].flatMap(b=>b.lineIds.flatMap(ink)))
	for(const line of raw.keys()){
		if(!free(line))continue
		const es=ink(line)
		if(!es.length||es.some(e=>occupied.has(e)||ends(e).some(v=>g.nodes[v].masses.length)))continue
		const core=trunk(es,incident)
		if(!core)continue
		const {path,forks,loops}=core,edges=ids(es)
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>edges.includes(i))))continue
		const marks=[],contacts=[],tips=sorted([path[0],path.at(-1)])
		let conflict=false
		for(const v of path){
			const sides=incident[v].filter(e=>!es.includes(e))
			const branches=sides.filter(e=>e.lineIds.some(i=>rows.has(i)))
			for(const e of sides.filter(e=>!branches.includes(e))){
				if(!tips.includes(v)||branches.length||!valid([e]))conflict=true
				contacts.push(e.id)
			}
			if(!branches.length)continue
			const labels=new Set(branches.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
			if(labels.size!==1||branches.length<2||new Set(branches.map(e=>e.a+e.b-v)).size!==branches.length)conflict=true
			// A repeated label at a junction with more than two
			// continuing paths cannot identify the row unambiguously.
			if(branches.filter(e=>incident[e.a+e.b-v].length>1).length>2)conflict=true
			marks.push({site:v,row:[...labels][0],branches:ids(branches)})
		}
		if(conflict||!marks.length||contacts.length>1)continue
		const staff=r.staves.find(s=>s.rows.some((_,j)=>s.id+'/'+j===marks[0].row))
		if(!staff)continue
		const names=staff.rows.map((_,j)=>staff.id+'/'+j)
		const present=new Set(marks.map(m=>m.row))
		const missing=names.filter(t=>!present.has(t))
		if(!missing.length||names.slice(1,-1).some(t=>!present.has(t)))continue
		const expected=names.filter(t=>present.has(t))
		if(marks[0].row!==expected[0])marks.reverse()
		if(marks.length!==expected.length||marks.some((m,j)=>m.row!==expected[j]))continue
		if(marks.some(m=>tips.includes(m.site)&&m.row!==names[0]&&m.row!==names.at(-1)))continue
		if(!valid(es)||marks.some(m=>m.branches.some(id=>!valid([incident[m.site].find(e=>e.id===id)]))))continue
		const alternatives=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>edges.includes(i)))
		out.push({line,mode:'interior-rows',system:staff.system,staves:[staff.id],claims:[],shafts:[],
			edges,marks,missing,tips,forks,loops,contacts,alternatives:alternatives.map(t=>({id:t.id,reading:t.class||null}))})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i)))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks,trunk}
