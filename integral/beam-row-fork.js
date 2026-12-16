'use strict'
const {evidence,chain}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const distinct=a=>[...new Set(a)]
const ends=e=>[e.a,e.b]
const one=a=>a.length===1?a[0]:undefined
function forks(ctx,im){
	const {g,r,rows,free,others}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const U=v=>g.nodes[v].x*r.frame.d[0]+g.nodes[v].y*r.frame.d[1]
	const out=[]
	for(const b of r.beams){
		if(!b.stems.length)continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s||!s.heads.length||s.beams.length!==1||s.staff!==ss[0].staff))continue
		const inner=ss.filter(s=>s.beamCount>s.beams.length)
		const outer=ss.filter(s=>!inner.includes(s))
		if(inner.length<2||outer.length!==2)continue
		const shafts=new Map(ss.map(s=>[s,distinct(s.lineIds.flatMap(ink))]))
		const touches=(s,v)=>shafts.get(s).some(e=>ends(e).includes(v))
		const anchorsByStem=distinct(shafts.get(inner[0]).flatMap(ends))
		const candidates=distinct(anchorsByStem.flatMap(v=>incident[v].flatMap(e=>e.lineIds.filter(free))))
		for(const line of candidates){
			const es=ink(line),vs=chain(es)
			if(!vs||!valid(es))continue
			const leaf=one([vs[0],vs.at(-1)].filter(v=>incident[v].length===1))
			if(leaf==null)continue
			if(vs[0]!==leaf)vs.reverse()
			const end=vs.at(-1),sites=inner.map(s=>one(vs.filter(v=>touches(s,v))))
			if(sites.some(v=>v==null||v===leaf||v===end)||distinct(sites).length!==inner.length)continue
			if(outer.some(s=>vs.some(v=>touches(s,v))))continue
			const extension=one(incident[end].filter(e=>!es.includes(e)&&e.lineIds.some(i=>others(line).includes(i))&&
				outer.some(s=>ends(e).some(v=>touches(s,v)))))
			if(!extension)continue
			const extra=one(extension.lineIds.filter(i=>others(line).includes(i)))
			if(extra==null||!ink(extra).includes(extension)||!es.some(e=>ink(extra).includes(e)))continue
			const last=ends(extension).find(v=>v!==end),attached=one(outer.filter(s=>touches(s,last)))
			if(!attached)continue
			const gap=outer.find(s=>s!==attached)
			const onRow=e=>e.lineIds.map(i=>rows.get(i)).filter(k=>k?.startsWith(gap.staff+'/'))
			const row=one(distinct(onRow(extension)).filter(k=>sites.every(v=>incident[v].some(e=>onRow(e).includes(k)))))
			if(!row)continue
			const ordered=inner.slice().sort((a,b)=>vs.indexOf(sites[inner.indexOf(a)])-vs.indexOf(sites[inner.indexOf(b)]))
			const contacts=ordered.map(s=>sites[inner.indexOf(s)])
			const anchors=distinct(shafts.get(gap).flatMap(ends)).filter(v=>incident[v].some(e=>!shafts.get(gap).includes(e)&&onRow(e).includes(row)))
			const first=one(anchors.filter(v=>(U(leaf)-U(v))*(U(leaf)-U(contacts[0]))<0))
			if(first==null)continue
			const route=[first,leaf,...contacts,last],sign=Math.sign(U(last)-U(first))
			if(route.slice(1).some((v,i)=>sign*(U(v)-U(route[i]))<=0))continue
			const arcs=g.edges.filter(e=>onRow(e).includes(row)&&!es.includes(e)).map(e=>({ends:ends(e),e}))
			const bypass=singlePath(arcs,first,contacts[0])
			if(!bypass)continue
			const members=[gap,...ordered,attached],ports=[first,...contacts,last]
			const arms=members.map((s,i)=>shafts.get(s).filter(e=>ends(e).includes(ports[i])&&!es.includes(e)))
			if(arms.some(a=>!a.length))continue
			const witness=distinct([...es,extension,...bypass.route.map(a=>a.e),...arms.flat()])
			if(witness.some(e=>taken.has(e.id))||!valid(witness))continue
			const pathEdges=[...es,extension]
			const contact=ports.map(v=>{
				const arms=pathEdges.filter(e=>ends(e).includes(v))
				if(!arms.length)return 'detached'
				return arms.every(e=>onRow(e).includes(row))?'via-staff':'joint'
			})
			const track=pathEdges.map(e=>e.id).sort((a,b)=>a-b)
			const records=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.some(i=>track.includes(i)))
			if(records.some(t=>t.class||!t.edges.every(i=>track.includes(i))))continue
			if(r.signals.some(t=>t.items?.some(i=>i.kind==='trăsătură'&&records.some(u=>u.id===i.id))))continue
			out.push({carrier:b.id,members:members.map(s=>s.id),line,extra,row,leaf,ports,track,contact,
				edges:witness.map(e=>e.id).sort((a,b)=>a-b),records:records.map(t=>t.id).sort((a,b)=>a-b)})
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.carrier===c.carrier||t.track.some(i=>c.track.includes(i))))).sort((a,b)=>a.carrier-b.carrier)
}
module.exports={forks}
