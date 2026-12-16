'use strict'
const {evidence,chain}=require('./beam-lanes')
const sorted=a=>a.sort((a,b)=>a-b)

// A competing stem can claim a crossing. Inspect only the branches
// outside its path. Never count the row labels of the path itself.
function hooks(ctx,im){
	const {g,r,rows}=ctx,{ink,incident,valid}=evidence(ctx,im)
	const out=[]
	for(const s of r.stems){
		if(s.lineIds.length!==1||s.beams.length||s.beamCount||r.beamGroups.some(a=>a.includes(s.id)))continue
		if(r.links.beamStem.some(t=>t.stemId===s.id)||r.beams.some(b=>b.stems.includes(s.id)))continue
		const [line]=s.lineIds
		if(rows.has(line)||[...r.barlines,...r.beams,...r.stems.filter(t=>t!==s)].some(t=>t.lineIds.includes(line)))continue
		if(r.signals.some(t=>t.reservedLines?.includes(line)))continue
		const es=ink(line),path=chain(es)
		if(!path||path.some(v=>g.nodes[v].masses.length))continue
		const edges=sorted(es.map(e=>e.id))
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>edges.includes(i))))continue
		const marks=[],spurs=[]
		let conflict=false
		for(const v of path){
			const branches=[]
			for(const e of new Set(incident[v])){
				if(es.includes(e))continue
				const tip=e.a+e.b-v
				const labels=new Set(e.lineIds.map(i=>rows.get(i)).filter(Boolean))
				if(!labels.size){
					if(incident[tip].length!==1||g.nodes[tip].masses.length||!valid([e]))conflict=true
					spurs.push(e.id)
				}else if(e.a===e.b){
					if(!valid([e]))conflict=true
					spurs.push(e.id)
				}else branches.push(e)
			}
			if(!branches.length)continue
			const labels=new Set(branches.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
			if(labels.size!==1||branches.length!==2||branches[0].a+branches[0].b===branches[1].a+branches[1].b)conflict=true
			marks.push({site:v,row:[...labels][0],branches:sorted(branches.map(e=>e.id))})
		}
		if(conflict||!marks.length)continue
		const staff=r.staves.find(t=>t.id===s.staff)
		if(!staff)continue
		const names=staff.rows.map((_,j)=>staff.id+'/'+j)
		const present=new Set(marks.map(m=>m.row))
		const missing=names.filter(t=>!present.has(t))
		if(names.slice(1,-1).some(t=>!present.has(t))||missing.length&&spurs.length)continue
		const expected=names.filter(t=>present.has(t))
		if(marks[0].row!==expected[0])marks.reverse()
		if(marks.length!==expected.length||marks.some((m,j)=>m.row!==expected[j]))continue
		const tips=sorted([path[0],path.at(-1)])
		if(marks.some(m=>tips.includes(m.site)&&m.row!==names[0]&&m.row!==names.at(-1)))continue
		// With incomplete exterior contacts require two free ends.
		// A head beyond an end can still extend that stem through a gap.
		if(missing.length){
			if(tips.some(v=>incident[v].length!==1))continue
			const V=t=>t.x*r.frame.n[0]+t.y*r.frame.n[1]
			const [a,b]=sorted(tips.map(v=>V(g.nodes[v])))
			const heads=r.heads.filter(h=>s.heads.includes(h.id))
			if(!heads.length||heads.some(h=>V(h)<=a||V(h)>=b))continue
		}
		if(!valid(es)||marks.some(m=>m.branches.some(id=>!valid([incident[m.site].find(e=>e.id===id)]))))continue
		const alternatives=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>edges.includes(i)))
		out.push({line,mode:missing.length?'interior-rows':'row-branches',system:staff.system,staves:[staff.id],
			claims:[],shafts:[s.id],edges,marks,missing,tips,spurs:sorted(spurs),
			alternatives:alternatives.map(t=>({id:t.id,reading:t.class||null}))})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i)))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks}
