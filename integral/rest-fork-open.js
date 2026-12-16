'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)
function openForks(ctx,im,trace=null){
	const {g,r,rows,isolated}=ctx
	const {incident,ink,valid}=evidence(ctx,im)
	const node=i=>g.nodes[i]
	const U=i=>node(i).x*r.frame.d[0]+node(i).y*r.frame.d[1]
	const V=i=>node(i).x*r.frame.n[0]+node(i).y*r.frame.n[1]
	const at=(i,p)=>node(i).x===p[0]&&node(i).y===p[1]
	const owned=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const out=[]
	for(const s of isolated){
		if(s.heads.length!==1||!s.headPoint||!s.freePoint)continue
		const [head]=s.heads,h=r.heads.find(t=>t.id===head)
		if(!h||h.hollow||h.stems.length!==1||h.stems[0]!==s.id||h.staff!==s.staff)continue
		if(r.links.accidentalHead.some(t=>t.head===head)||r.links.beamStem.some(t=>t.stemId===s.id))continue
		const signals=r.signals.filter(t=>t.heads?.includes(head)||t.stems?.includes(s.id))
		if(trace&&r.signals.some(t=>t.near?.includes(s.id)))continue
		if(signals.some(t=>!(t.kind==='cap-lipit'||trace&&t.kind==='tijă-curată-gol')||t.heads?.some(i=>i!==head)||t.stems?.some(i=>i!==s.id)))continue
		const shaft=[...new Set(s.lineIds.flatMap(ink))]
		const vertices=[...new Set(shaft.flatMap(ends))]
		const starts=vertices.filter(i=>at(i,s.headPoint)),tips=vertices.filter(i=>at(i,s.freePoint))
		if(starts.length!==1||tips.length!==1)continue
		const [start]=starts,[tip]=tips
		if(V(start)>=V(tip))continue
		const path=singlePath(shaft.map(e=>({ends:ends(e),e})),start,tip)
		if(!path||path.vertices.some(i=>node(i).masses.length))continue
		const tail=path.route.map(t=>t.e)
		if(trace){
			const proof=trace({ctx,incident,ink,valid,U,V,s,h,start,tip,path,tail,owned})
			if(proof)out.push({stem:s.id,heads:[head],staff:s.staff,proof})
			continue
		}
		const byRow=new Map(),arms=[]
		let conflict=false
		for(const v of path.vertices){
			for(const e of incident[v]){
				if(tail.includes(e))continue
				const labels=[...new Set(e.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')&&ink(i).includes(e)).map(i=>rows.get(i)))]
				const end=ends(e).find(i=>i!==v)
				if(end==null||path.vertices.includes(end)){conflict=true;break}
				if(labels.length===1){
					const row=labels[0]
					if(!byRow.has(row))byRow.set(row,[])
					byRow.get(row).push({e,v,end})
				}else if(!labels.length&&v===start&&incident[end].length===1&&!node(end).masses.length&&V(end)<V(start)){
					arms.push({e,end})
				}else conflict=true
			}
		}
		if(conflict||arms.length!==2||!byRow.size)continue
		if(!arms.some(t=>U(t.end)<U(start))||!arms.some(t=>U(t.end)>U(start)))continue
		const support=[]
		for(const sides of byRow.values()){
			if(sides.length!==2||!sides.some(t=>U(t.end)<U(t.v))||!sides.some(t=>U(t.end)>U(t.v)))conflict=true
			support.push(...sides.map(t=>t.e))
		}
		const body=[...tail,...arms.map(t=>t.e)]
		if(conflict||body.some(e=>owned.has(e.id))||!valid(body)||!valid([...body,...support]))continue
		out.push({stem:s.id,heads:[head],staff:s.staff,proof:{edges:ids(body),support:ids(support),fork:start,tip}})
	}
	return out.filter(c=>!out.some(t=>t!==c&&t.proof.edges.some(i=>c.proof.edges.includes(i)))).sort((a,b)=>a.stem-b.stem)
}
module.exports={openForks}
