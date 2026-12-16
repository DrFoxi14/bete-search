'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const sorted=a=>a.sort((a,b)=>a-b)

// A trace can stop in the last space. Keep this as a possible boundary
// only if it passes through every interior row, with both ends beyond
// the interior crossings. Record the missing outer contacts explicitly.
function hooks(ctx,im){
	const {g,r,rows,raw,free}=ctx,{ink,incident,valid}=evidence(ctx,im)
	const out=[]
	const occupied=new Set([...r.barlines,...r.stems,...r.beams].flatMap(b=>b.lineIds.flatMap(ink)))
	for(const line of raw.keys()){
		if(!free(line))continue
		const es=ink(line),path=chain(es)
		if(!path||path.some(v=>g.nodes[v].masses.length)||es.some(e=>occupied.has(e)))continue
		const edges=sorted(es.map(e=>e.id))
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>edges.includes(i))))continue
		const marks=[]
		let conflict=false
		for(const v of path){
			const sides=incident[v].filter(e=>!es.includes(e))
			if(!sides.length)continue
			// A row can terminate here or continue through the joint.
			const names=new Set(sides.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
			if(names.size!==1||sides.length>2||sides.some(e=>!e.lineIds.some(i=>rows.has(i)))){
				conflict=true
				break
			}
			marks.push({site:v,row:[...names][0],branches:sorted(sides.map(e=>e.id))})
		}
		if(conflict||!marks.length)continue
		const staff=r.staves.find(s=>s.rows.some((_,j)=>s.id+'/'+j===marks[0].row))
		if(!staff)continue
		const names=staff.rows.map((_,j)=>staff.id+'/'+j)
		const present=new Set(marks.map(m=>m.row))
		const missing=names.filter(t=>!present.has(t))
		if(!missing.length||names.slice(1,-1).some(t=>!present.has(t)))continue
		const expected=names.filter(t=>present.has(t))
		if(marks[0].row!==expected[0])marks.reverse()
		if(marks.length!==expected.length||marks.some((m,j)=>m.row!==expected[j]))continue
		const tips=sorted([path[0],path.at(-1)])
		if(marks.some(m=>tips.includes(m.site)&&m.row!==names[0]&&m.row!==names.at(-1)))continue
		if(!valid(es)||marks.some(m=>m.branches.some(id=>!valid([incident[m.site].find(e=>e.id===id)]))))continue
		const alternatives=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>edges.includes(i)))
		out.push({line,mode:'interior-rows',system:staff.system,staves:[staff.id],claims:[],shafts:[],
			edges,marks,missing,tips,alternatives:alternatives.map(t=>({id:t.id,reading:t.class||null}))})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i)))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks}
