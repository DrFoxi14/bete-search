'use strict'
const {primitives}=require('./pen-motifs')
const {terminalSample}=require('./terminal-sample')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const leaf=v=>at.get(v)?.length===1&&!g.nodes[v].masses.length
	for(const flag of r.signals.filter(t=>t.kind==='steag-ambiguu')){
		const s=r.stems.find(t=>t.id===only(flag.stems)),h=r.heads.find(t=>t.id===only(flag.heads))
		if(!s?.freePoint||!s.headPoint||!h||s.staff!==h.staff||s.beams.length||s.beamCount||only(h.stems)!==s.id||only(s.heads)!==h.id)continue
		const st=r.staves.find(t=>t.id===s.staff)
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
		if(!st||s.alternatives?.some(t=>t.source!=='steag')||signals.some(t=>t!==flag&&(t.kind!=='cap-lipit'||only(t.heads)!==h.id||only(t.stems)!==s.id)))continue
		const link=only(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id))
		if(link?.headId!==h.id||link.stemId!==s.id||r.links.accidentalHead.some(t=>t.headId===h.id)||r.symbols.some(t=>t.heads?.includes(h.id)))continue
		const a=only(g.nodes.filter(v=>xy(v).join()===s.headPoint.join())),z=only(g.nodes.filter(v=>xy(v).join()===s.freePoint.join()))
		if(!a||!z||a.masses.length||z.masses.length||r.heads.some(q=>q.x===z.x&&q.y===z.y))continue
		const shaft=only(at.get(a.id)?.filter(e=>other(e,a.id)===z.id&&edges.get(e.id).some(i=>s.lineIds.includes(i)))||[])
		if(!shaft)continue
		const rows=st.rows.flatMap(q=>q.lineIds)
		const pairs=z.through.map(ids=>at.get(z.id).filter(e=>ids.includes(e.id)))
		const row=only(pairs.filter(es=>es.length===2&&es.every(e=>edges.get(e.id).some(i=>rows.includes(i)))))
		const ids=flag.items?.flatMap(i=>r.unexplained.find(q=>q.kind===i.kind&&q.id===i.id)?.edges||[])||[]
		const arms=only(pairs.filter(es=>es.length===2&&es.every(e=>ids.includes(e.id)&&leaf(other(e,z.id)))))
		if(!row||!arms||row.some(e=>arms.includes(e))||!edges.get(arms[0].id).some(i=>!rows.includes(i)&&edges.get(arms[1].id).includes(i)))continue
		const trunk=g.edges.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i)))
		const raster=trunk.map(e=>{
			const end=only([e.a,e.b].filter(leaf))
			return end===undefined?e:terminalSample(e,g.nodes,end)||e
		})
		if(!at.get(a.id).every(e=>trunk.includes(e))||!supported(raster,g.nodes,im)||!supported([...row,...arms,shaft],g.nodes,im))continue
		if([...arms,...row,...trunk].some(e=>reserved.has(e.id)))continue
		out.push({stem:s.id,head:h.id,x:z.x,y:z.y,root:a.id,tip:z.id,edges:[...trunk,...row,...arms].map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.tip===q.tip))
}
function apply({relations:r},p){
	require('./pen-beam-interior').reverse(r,p,'pen-row-pivot')
}
module.exports={candidates,apply}
