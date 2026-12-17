'use strict'
const {sampled}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
// Preserve the order of boundary candidates in the staff frame.
function brackets(r,l,staff){
	const us=l.points.map(([x,y])=>x*r.frame.d[0]+y*r.frame.d[1])
	const lo=Math.min(...us),hi=Math.max(...us)
	const bars=r.barlines.filter(b=>b.staves.includes(staff)&&Number.isFinite(b.U)).sort((a,b)=>a.U-b.U)
	if(bars.some(b=>lo<=b.U&&b.U<=hi))return
	const left=bars.findLast(b=>b.U<lo),right=bars.find(b=>b.U>hi)
	if(left&&right)return [left.id,right.id]
}
function candidates({relations:r,res},im){
	const systems=r.systems
	if(!systems.length)return []
	const g=res.graph,labels=new Map(),edges=new Map(),at=g.nodes.map(()=>new Set())
	for(const s of r.staves)for(const [i,row] of s.rows.entries())for(const id of row.lineIds)labels.set(id,s.id+'/'+i)
	const used=new Set([...r.barlines,...r.stems,...r.beams,...r.symbols].flatMap(t=>t.lineIds||[]))
	for(const t of r.signals)for(const i of t.reservedLines||[])used.add(i)
	for(const e of g.edges)for(const id of e.lineIds){
		if(!edges.has(id))edges.set(id,[])
		edges.get(id).push(e)
		if(labels.has(id))for(const v of [e.a,e.b])at[v].add(labels.get(id))
	}
	const key=([x,y])=>Math.round(x)+im.width*Math.round(y)
	const raster=new Map(),out=[]
	function mark(map,p,label){
		if(!im.v[key(p)])return
		const [x,y]=p.map(Math.round)
		// Closed 8-neighbourhood in the observed foreground.
		for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
			const k=i+j*im.width
			if(i<0||i>=im.width||!im.v[k])continue
			if(!map.has(k))map.set(k,new Set())
			map.get(k).add(label)
		}
	}
	for(const l of res.lines){
		if(used.has(l.id)||labels.has(l.id)||!edges.has(l.id))continue
		const es=edges.get(l.id),sites=new Set(es.flatMap(e=>[e.a,e.b]))
		const hits=new Set([...sites].flatMap(i=>[...at[i]]))
		const system=only(systems.filter(y=>y.staves.every(id=>[...hits].filter(k=>k.startsWith(id+'/')).length>1)))
		if(!system)continue
		const names=system.staves.flatMap(id=>r.staves.find(s=>s.id===id).rows.map((_,j)=>id+'/'+j))
		if([...hits].some(k=>!names.includes(k)))continue
		let bracketingBars
		if(system.staves.length===1){
			if(!hits.has(names[0])||!hits.has(names.at(-1))||!names.slice(1,-1).some(k=>hits.has(k)))continue
			bracketingBars=brackets(r,l,system.staves[0])
			if(!bracketingBars)continue
		}
		const trace=sampled(l).points.map(key)
		if(!trace.length||!trace.every(k=>im.v[k]))continue
		if(!raster.size)for(const row of res.lines)if(labels.has(row.id)){
			for(const pt of sampled(row).points)mark(raster,pt,labels.get(row.id))
		}
		const nodes=new Map()
		for(const i of sites)if(at[i].size===1){
			const n=g.nodes[i]
			for(const pt of [...n.pixels,[n.x,n.y]])mark(nodes,pt,...at[i])
		}
		const marks=[]
		for(const k of trace){
			const here=new Set([...(nodes.get(k)||[]),...(raster.get(k)||[])])
			if(here.size>1){marks.length=0;break}
			if(here.size&&marks.at(-1)!==[...here][0])marks.push(...here)
		}
		const expected=names.filter(k=>hits.has(k))
		if(marks[0]!==expected[0])marks.reverse()
		if(marks.length!==expected.length||marks.some((k,i)=>k!==expected[i]))continue
		out.push({...(bracketingBars?{bracketingBars}:{}),line:l.id,system:system.id,staves:system.staves,marks,missing:names.filter(k=>!hits.has(k)),edges:es.map(e=>e.id)})
	}
	return out.filter(q=>!out.some(t=>t!==q&&t.edges.some(i=>q.edges.includes(i))))
}
module.exports={candidates}
