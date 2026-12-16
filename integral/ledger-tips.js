'use strict'
const {evidence}=require('./beam-lanes')
const {rasterTips}=require('./ink-tip')
const {partition}=require('./dot-partition')
const ends=e=>[e.a,e.b]
function tips(ctx,im){
	const {g,r,rows}=ctx,{byId,incident,valid,ink}=evidence(ctx,im)
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură')
	const out=[]
	for(const t of r.signals){
		if(t.kind!=='punct-ambiguu'||t.dots!==1||t.items.length<2||t.heads.length!==1||t.stems.length!==1)continue
		const [head]=t.heads,[stem]=t.stems
		const h=r.heads.find(q=>q.id===head)
		if(!h||!h.stems.includes(stem)||!r.stems.some(s=>s.id===stem&&s.heads.includes(head)))continue
		const arms=t.items.map(i=>i.kind==='trăsătură'&&strokes.find(u=>u.id===i.id))
		if(arms.some(u=>!u||u.class||u.edges.length!==1||r.signals.some(q=>q!==t&&q.items?.some(i=>i.kind===u.kind&&i.id===u.id))))continue
		const es=arms.map(u=>byId.get(u.edges[0]))
		if(new Set(es).size!==es.length||es.some(e=>!e||e.a===e.b))continue
		const joint=ends(es[0]).find(i=>es.every(e=>ends(e).includes(i)))
		if(joint==null||incident[joint].length!==es.length+1||g.nodes[joint].masses.length)continue
		const free=es.map(e=>e.a===joint?e.b:e.a)
		if(free.some(i=>incident[i].length!==1||g.nodes[i].masses.length))continue
		const parent=incident[joint].find(e=>!es.includes(e))
		if(!parent||parent.a===parent.b||!valid([parent,...es.map(e=>rasterTips(e,g.nodes))]))continue
		const lines=parent.lineIds.filter(i=>!rows.has(i)&&ink(i).includes(parent)&&
			es.every(e=>e.lineIds.length===1&&e.lineIds[0]===i))
		if(lines.length!==1)continue
		const owners=strokes.filter(u=>u.edges?.includes(parent.id)&&u.class==='linie-suplimentară')
		if(owners.length!==1||owners[0].ledgerHeads?.length!==1||owners[0].ledgerHeads[0]!==head)continue
		if(r.stems.some(s=>s.lineIds.includes(lines[0]))||r.symbols.some(q=>q.edges?.some(i=>es.some(e=>e.id===i))))continue
		const split=partition(g,r,h,joint,parent,es,lines[0],ink)
		if(es.length!==2&&(!split||!valid([parent,...es])))continue
		out.push({...(split?{split}:{}),head,stem,joint,line:lines[0],ledger:owners[0].id,parent:parent.id,
			edges:es.map(e=>e.id).sort((a,b)=>a-b),arms:arms.map(u=>u.id).sort((a,b)=>a-b)})
	}
	return out.sort((a,b)=>a.head-b.head)
}
module.exports={tips}
