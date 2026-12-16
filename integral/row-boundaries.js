'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const sorted=a=>a.sort((a,b)=>a-b)

// Read only lateral witnesses. A row label carried by the crossing
// itself cannot establish which row was crossed at that junction.
function hooks(ctx,im){
	const {g,r,raw,rows,free}=ctx,{ink,incident,valid}=evidence(ctx,im)
	const out=[]
	const labels=e=>unique(e.lineIds.map(i=>rows.get(i)).filter(Boolean))
	const occupied=new Set(r.barlines.flatMap(b=>b.lineIds.flatMap(ink)))
	for(const line of raw.keys()){
		if(rows.has(line)||r.symbols.some(t=>t.lineIds?.includes(line)))continue
		const shafts=r.stems.filter(s=>s.lineIds.includes(line))
		if(!free(line)){
			if(shafts.length!==1||shafts[0].lineIds.length!==1)continue
			const [s]=shafts
			if(s.beams.length||s.beamCount||r.beamGroups.some(a=>a.includes(s.id)))continue
			if(r.links.beamStem.some(t=>t.stemId===s.id)||r.beams.some(b=>b.stems.includes(s.id)))continue
			if([...r.barlines,...r.beams].some(t=>t.lineIds.includes(line))||r.signals.some(t=>t.reservedLines?.includes(line)))continue
		}
		const es=ink(line),sites=unique(es.flatMap(ends))
		const contacts=new Map(sites.map(v=>[v,unique(incident[v].flatMap(labels))]))
		const all=new Set([...contacts.values()].flat())
		const options=[]
		for(const staff of r.staves){
			const names=staff.rows.map((_,j)=>staff.id+'/'+j)
			if(!names.every(t=>all.has(t)))continue
			const ports=name=>sites.filter(v=>contacts.get(v).includes(name))
			const arcs=es.map(e=>({ends:ends(e),e}))
			for(const a of ports(names[0]))for(const b of ports(names.at(-1))){
				const path=singlePath(arcs,a,b)
				if(!path||path.vertices.some(v=>g.nodes[v].masses.length))continue
				const route=path.route.map(t=>t.e)
				if(route.some(e=>occupied.has(e))||!valid(route))continue
				const marks=[],spurs=[]
				let reject=false
				for(const v of path.vertices){
					const sides=incident[v].filter(e=>!route.includes(e))
					const witness=sides.filter(e=>labels(e).length)
					for(const e of sides.filter(t=>!witness.includes(t))){
						const tip=e.a===v?e.b:e.a
						if(!e.lineIds.includes(line)||incident[tip].length!==1||g.nodes[tip].masses.length||!valid([e]))reject=true
						spurs.push(e.id)
					}
					if(!witness.length)continue
					const rowsHere=unique(witness.flatMap(labels))
					if(rowsHere.length!==1||rowsHere[0]!==names[marks.length])reject=true
					const supported=witness.filter(e=>valid([e]))
					if(!supported.length)reject=true
					marks.push({site:v,row:rowsHere[0],branches:sorted(supported.map(e=>e.id))})
				}
				if(reject||marks.length!==names.length||marks[0].site!==a||marks.at(-1).site!==b)continue
				const edges=sorted(route.map(e=>e.id))
				if(r.symbols.some(t=>t.edges?.some(i=>edges.includes(i))))continue
				options.push({line,mode:'row-branches',system:staff.system,staves:[staff.id],claims:[],shafts:shafts.map(s=>s.id),
					edges,marks,spurs:sorted(spurs)})
			}
		}
		if(options.length===1)out.push(options[0])
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i)))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks}
