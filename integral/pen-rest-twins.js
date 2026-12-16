'use strict'
const {sampled,supported}=require('./anchor-cycle')
const echo=require('./pen-row-echo')
const {primitives}=require('./pen-motifs')
const only=xs=>xs.length===1?xs[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(q=>q.kind==='trăsătură').map(q=>q.id)))
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const g=res.graph,{at,edges}=primitives(res)
	const pool=r.unexplained.filter(t=>t.kind==='trăsătură'&&!used.has(t.id)&&t.edges?.length&&!t.edges.some(i=>claimed.has(i))&&t.assignedStem==null&&t.staves.length===1&&t.touches&&
		['heads','stems','barlines','beams','masses'].every(k=>!t.touches[k].length))
	const free=new Set(pool.flatMap(t=>t.edges))
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const V=n=>n.x*r.frame.n[0]+n.y*r.frame.n[1]
	const groups=[]
	for(const t of pool){
		if(t.edges.length!==2)continue
		const [a,b]=t.edges.map(i=>g.edges[i]),v=only([a.a,a.b].filter(i=>i===b.a||i===b.b))
		if(v===undefined||at.get(v).length!==4||!g.nodes[v].through.some(pair=>pair.every(i=>t.edges.includes(i))))continue
		const ends=[a,b].map(e=>other(e,v))
		if(!ends.every(i=>at.get(i).length===1))continue
		const st=r.staves.find(s=>s.id===t.staves[0])
		for(const link of at.get(v).filter(e=>e!==a&&e!==b)){
			const w=other(link,v)
			if(at.get(w).length!==3||U(g.nodes[w])>=U(g.nodes[v]))continue
			const third=only(at.get(w).filter(e=>free.has(e.id)&&at.get(other(e,w)).length===1))
			if(!third)continue
			const left=at.get(w).find(e=>e!==third&&e!==link),right=at.get(v).find(e=>e!==a&&e!==b&&e!==link)
			const row=only(st.rows.filter(q=>[left,right].every(e=>edges.get(e.id).some(i=>q.lineIds.includes(i)))))
			if(!row)continue
			const side=i=>V(g.nodes[i])-row.a-row.b*U(g.nodes[i])
			if(side(ends[0])*side(ends[1])>=0||side(other(third,w))>=0)continue
			const strokes=pool.filter(q=>q.staves[0]===st.id&&q.edges.some(i=>i===third.id||i===link.id))
			if(!strokes.some(q=>q.edges.includes(third.id))||strokes.some(q=>q.edges.some(i=>i!==link.id&&i!==third.id)))continue
			const body=[a,b,link,third]
			if(body.some(e=>claimed.has(e.id))||!supported(body,g.nodes,im))continue
			groups.push({v,w,left,right,row,st,proof:{form:'rest',staff:st.id,edges:body.map(e=>e.id),strokes:[t.id,...strokes.map(q=>q.id)]}})
		}
	}
	const matches=new Set(),out=[]
	for(const a of groups)for(const b of groups){
		if(a.right!==b.left||a.row!==b.row||!supported([a.right],g.nodes,im))continue
		if(r.barlines.some(t=>t.staves.includes(a.st.id)&&U(g.nodes[a.w])<=t.U&&t.U<=U(g.nodes[b.v])))continue
		matches.add(a)
		matches.add(b)
	}
	for(const q of matches){
		const peers=[...matches].filter(t=>t!==q&&(t.left===q.right||t.right===q.left)&&t.row===q.row)
		out.push({...q.proof,neighbors:peers.map(t=>t.v)})
		if(peers.some(t=>t.left===q.right))continue
		const {st,row}=q,crossing=other(q.right,q.v)
		const rail=at.get(crossing).filter(e=>e!==q.right&&g.nodes[crossing].through.some(pair=>pair.includes(e.id)&&!pair.includes(q.right.id)))
		if(rail.length!==2)continue
		for(const e of rail){
			const tip=other(e,crossing),f=g.nodes[tip]
			if(at.get(tip).length!==1||!supported([q.right,e],g.nodes,im))continue
			const s=only(r.stems.filter(s=>s.staff===st.id&&s.freePoint?.[0]===f.x&&s.freePoint[1]===f.y&&s.lineIds.some(i=>edges.get(e.id).includes(i))))
			if(!s||s.heads.length!==1||s.beams.length||s.beamCount||r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
			const direction=Math.sign(V(f)-V(g.nodes[crossing])),adjacent=st.rows[st.rows.indexOf(row)+direction]
			if(!adjacent||!direction)continue
			const bounds=[...r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U),...r.heads.filter(h=>h.staff===st.id&&!s.heads.includes(h.id)).map(U)]
			const hi=Math.min(...bounds.filter(x=>x>U(f)))
			if(!Number.isFinite(hi))continue
			const arms=[]
			for(const t of pool){
				if(t.staves[0]!==st.id||t.edges.length!==1)continue
				const root=g.edges[t.edges[0]]
				for(const v of [root.a,root.b]){
					const fork=other(root,v),es=at.get(fork)
					if(es.length!==3||at.get(v).length!==3||U(g.nodes[v])<=U(f))continue
					const tails=es.filter(z=>z!==root)
					if(!tails.every(z=>free.has(z.id)&&at.get(other(z,fork)).length===1))continue
					const pair=at.get(v).filter(z=>z!==root)
					if(!g.nodes[v].through.some(p=>pair.every(z=>p.includes(z.id))))continue
					const turn=only(pair.filter(z=>at.get(other(z,v)).length===2&&edges.get(z.id).some(i=>es.every(y=>edges.get(y.id).includes(i)))))
					if(!turn||!pair.some(z=>z!==turn&&edges.get(z.id).some(i=>adjacent.lineIds.includes(i))))continue
					const end=other(turn,v)
					if(U(g.nodes[end])<=U(f)||U(g.nodes[end])>=U(g.nodes[v])||!at.get(end).some(z=>z!==turn&&edges.get(z.id).some(i=>adjacent.lineIds.includes(i))))continue
					if(es.some(z=>U(g.nodes[other(z,fork)])>=hi)||!supported([...es,turn],g.nodes,im))continue
					const strokes=pool.filter(y=>y.staves[0]===st.id&&y.edges.length===1&&es.some(z=>z.id===y.edges[0]))
					if(strokes.length!==es.length)continue
					const paper=sampled({points:[s.freePoint,[g.nodes[end].x,g.nodes[end].y]]}).points.filter(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)])
					if(paper.length)arms.push({form:'flag',staff:st.id,stem:s.id,head:s.heads[0],edges:es.map(z=>z.id),bridge:turn.id,strokes:strokes.map(y=>y.id),paper})
				}
			}
			if(arms.length===1)out.push(arms[0])
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i))))
}
function apply(input,p){
	const source='pen-rest-twins'
	if(p.form==='rest')return echo.apply(input,p,source)
	input.relations.signals.push({source,staff:p.staff,hypothesis:true,kind:'steag-ambiguu',heads:[p.head],stems:[p.stem],flags:1,
		items:p.strokes.map(id=>({kind:'trăsătură',id})),readings:['fără steag','un steag'],proof:p})
}
module.exports={candidates,apply}
