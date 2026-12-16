'use strict'
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const unique=a=>[...new Set(a)]
// A primitive can be shared at a crossing, but it cannot supply two
// independent sides. Keep all injective assignments of the four sides.
function assignments(sides,used=[]){
	if(!sides.length)return [used]
	return sides[0].filter(i=>!used.includes(i)).flatMap(i=>assignments(sides.slice(1),[...used,i]))
}
function grids(ctx,im){
	const {g,r,rows,isolated}=ctx
	const {incident,ink,valid}=evidence(ctx,im)
	const plain=e=>e.a!==e.b&&!e.lineIds.some(i=>rows.has(i))
	const own=e=>e.lineIds.filter(i=>!rows.has(i)&&ink(i).includes(e)).sort((a,b)=>a-b)
	const eligible=isolated.filter(s=>{
		if(s.heads.length!==1||s.lineIds.length!==1)return false
		const [head]=s.heads,h=r.heads.find(t=>t.id===head)
		if(h?.stems.length!==1||h.stems[0]!==s.id||h.staff!==s.staff)return false
		if(r.links.accidentalHead.some(t=>t.head===head)||r.links.beamStem.some(t=>t.stemId===s.id))return false
		return r.signals.filter(t=>t.heads?.includes(head)||t.stems?.includes(s.id)).every(t=>
			['umplere-ambiguă','tijă-din-punte'].includes(t.kind)&&t.heads?.length===1&&t.stems?.length===1)
	})
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const items=new Set(r.signals.flatMap(t=>t.items||[]).filter(t=>t.kind==='trăsătură').map(t=>t.id))
	for(const t of r.unexplained)if(t.kind==='trăsătură'&&items.has(t.id))for(const i of t.edges||[])claimed.add(i)
	const options=[]
	function add(stems,rim,arms,sides,mass,shared=[]){
		const all=[...rim,...arms.flat(),...shared]
		if(all.some(e=>claimed.has(e.id)))return
		const lines=assignments(sides).filter(a=>stems.every(s=>a.includes(s.lineId))&&
			a.every(i=>ctx.free(i)||stems.some(s=>s.lineId===i)))
		if(!lines.length)return
		const runs=mass?mass.runs.map(([y,x,z])=>({a:mass.nodes[0],b:mass.nodes[0],points:[[x,y],[z,y]]})):[]
		if(!valid([...rim,...runs])||!valid([...all,...runs]))return
		const proof={kind:'grid-cycle',rim:ids(rim),branches:arms.map(ids).sort((a,b)=>a[0]-b[0]),
			lines:unique(lines.map(a=>[...a].sort((a,b)=>a-b).join('/'))).sort().map(k=>k.split('/').map(Number)),
			masses:mass?[mass.id]:[],shared:ids(shared)}
		options.push({staff:stems[0].staff,owners:stems.map(s=>s.id),proof})
	}
	for(const s of eligible){
		const shaft=ink(s.lineId)
		for(const a of shaft.filter(plain)){
			const [u,v]=ends(a)
			for(const b of incident[v].filter(plain)){
				const w=other(b,v)
				if(w===u)continue
				for(const d of incident[u].filter(plain)){
					const x=other(d,u)
					if(x===v||x===w)continue
					const opposite=incident[w].filter(e=>plain(e)&&other(e,w)===x)
					if(opposite.length!==1)continue
					const [c]=opposite,rim=[a,b,c,d]
					const corners=[u,v,w,x]
					const arms=corners.map(i=>incident[i].filter(e=>plain(e)&&!rim.includes(e)&&!corners.includes(other(e,i))))
					if(arms.some(es=>!es.length))continue
					add([s],rim,arms,[[s.lineId],own(b),own(c),own(d)])
				}
			}
		}
		// Opposite sides have been read as two unrelated stems. A
		// shared staff segment has an independent return between the
		// same nodes. One corner is a connected region of original ink.
		for(const a of shaft.filter(e=>!plain(e)&&e.a!==e.b)){
			for(const u of ends(a)){
				const v=other(a,u)
				for(const id of g.nodes[u].masses){
					const m=g.masses.find(t=>t.id===id)
					if(!m?.runs.length||m.nodes.includes(v))continue
					for(const b of incident[v].filter(plain)){
						const w=other(b,v)
						if(m.nodes.includes(w))continue
						const shared=incident[v].filter(e=>e!==b&&!plain(e)&&other(e,v)===w)
						if(shared.length!==1)continue
						const cross=own(shared[0]).filter(i=>b.lineIds.includes(i))
						if(!cross.length)continue
						for(const c of incident[w].filter(e=>plain(e)&&e!==b)){
							const x=other(c,w)
							if(x===v||m.nodes.includes(x))continue
							const peers=eligible.filter(t=>t!==s&&t.staff===s.staff&&ink(t.lineId).includes(c))
							if(peers.length!==1)continue
							const [peer]=peers
							const d=incident[x].filter(e=>plain(e)&&m.nodes.includes(other(e,x))&&other(e,x)!==u)
							if(d.length!==1)continue
							const rim=[a,b,c,d[0]]
							const arms=[v,w,x].map(i=>incident[i].filter(e=>plain(e)&&!rim.includes(e)&&![v,w,x,...m.nodes].includes(other(e,i))))
							if(arms.some(es=>!es.length))continue
							if(!arms[0].some(e=>shaft.includes(e))||!arms[1].some(e=>ink(peer.lineId).includes(e)))continue
							add([s,peer],rim,arms,[[s.lineId],cross,[peer.lineId],own(d[0])],m,shared)
						}
					}
				}
			}
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.owners.some(i=>c.owners.includes(i))||t.proof.rim.some(i=>c.proof.rim.includes(i)))))
		.flatMap(c=>c.owners.map(i=>({head:r.stems.find(s=>s.id===i).heads[0],stems:[i],retained:[],...c})))
}
module.exports={grids,assignments}
