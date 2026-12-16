'use strict'
const {evidence}=require('./beam-lanes')
const one=xs=>xs.length===1?xs[0]:undefined
function ledgerPairs(ctx,im){
	const {r,g,free,rows}=ctx,{byId,incident,valid}=evidence(ctx,im)
	const project=axis=>p=>p[0]*axis[0]+p[1]*axis[1]
	const U=project(r.frame.d),V=project(r.frame.n)
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const strokes=[]
	for(const t of r.unexplained){
		if(t.kind!=='trăsătură'||t.edges?.length!==1)continue
		const e=byId.get(t.edges[0])
		if(!e||!e.lineIds.every(free)||![e.a,e.b].every(v=>incident[v].length===1&&!g.nodes[v].masses.length))continue
		const us=e.points.map(U)
		strokes.push({t,e,l:Math.min(...us),h:Math.max(...us)})
	}
	const tips=r.stems.filter(s=>s.headPoint&&s.freePoint)
	const out=[]
	function tip(s){
		const [x,y]=s.headPoint
		const v=one(g.nodes.filter(n=>n.x===x&&n.y===y))
		if(!v||v.masses.length)return
		const e=one(incident[v.id])
		if(!e||claimed.has(e.id)||!e.lineIds.some(i=>s.lineIds.includes(i))||!valid([e]))return
		const w=e.a===v.id?e.b:e.a
		return {id:e.id,rows:new Set(incident[w].flatMap(a=>a.lineIds.map(i=>rows.get(i)).filter(Boolean)))}
	}
	for(const gap of r.signals.filter(t=>t.kind==='cap-prin-gol')){
		const h=one(r.heads.filter(h=>gap.heads?.includes(h.id)))
		if(!h||h.stems.length!==1)continue
		const s=tips.find(t=>t.id===h.stems[0])
		if(!s||s.staff!==h.staff||s.heads[0]!==h.id||gap.heads.length!==1||gap.stems?.length!==1||s.heads.length!==1||!gap.stems?.includes(s.id))continue
		if(!one(r.links.headStem.filter(l=>l.headId===h.id||l.stemId===s.id)))continue
		const a=[h.x,h.y],side=Math.sign(V(s.headPoint)-V(s.freePoint))
		const D=p=>side*V(p)
		const wraps=(e,p)=>e.l<U(p)&&U(p)<e.h
		const ledger=one(strokes.filter(z=>z.t.ledgerHeads?.includes(h.id)&&wraps(z,a)))
		if(!ledger||wraps(ledger,s.headPoint)||claimed.has(ledger.e.id)||!valid([ledger.e]))continue
		const t=one(tips.filter(v=>v.staff===s.staff&&wraps(ledger,v.headPoint)))
		if(!t||r.links.headStem.some(l=>l.stemId===t.id)||!t.beams.length||t.heads.length||D(t.headPoint)<=D(t.freePoint))continue
		if(!ledger.e.points.every(p=>D(t.headPoint)<D(p)&&D(p)<D(a)))continue
		const u=tip(s),v=tip(t)
		const row=u&&v&&one([...u.rows].filter(k=>k.startsWith(s.staff+'/')&&v.rows.has(k)))
		if(!row)continue
		const between=p=>(U(p)-U(t.headPoint))*(U(p)-U(s.headPoint))<0
		if(tips.some(z=>z.staff===s.staff&&between(z.headPoint)&&tip(z)?.rows.has(row)))continue
		let boundary=Infinity
		for(const e of g.edges){
			if(!e.lineIds.some(i=>rows.has(i)&&!rows.get(i).startsWith(s.staff+'/')))continue
			const us=e.points.map(U)
			if(Math.min(...us)>U(s.headPoint)||Math.max(...us)<U(s.headPoint))continue
			for(const p of e.points)if(D(p)>D(s.headPoint))boundary=Math.min(boundary,D(p))
		}
		for(const z of strokes){
			if(!wraps(z,s.headPoint)||!z.t.ledgerHeads?.length)continue
			for(const p of z.e.points)if(D(p)>D(s.headPoint))boundary=Math.min(boundary,D(p))
		}
		const stack=strokes.filter(z=>wraps(z,s.headPoint)&&z.e.points.every(p=>D(p)>D(s.headPoint)&&D(p)<boundary))
		const supports=stack.filter(z=>z.e.points.every(p=>D(p)<D(a)))
		if(!supports.length||supports.some(z=>z.t.class||wraps(z,t.headPoint)))continue
		const beyond=one(stack.filter(z=>!supports.includes(z)))
		if(!beyond||beyond.t.class||!supports.every(z=>z.l<beyond.l&&beyond.h<z.h))continue
		if(!stack.every(z=>!claimed.has(z.e.id)&&valid([z.e])))continue
		const ids=stack.map(z=>z.t.id)
		const claims=r.signals.filter(q=>q.items?.some(i=>i.kind==='trăsătură'&&ids.includes(i.id)))
		if(claims.some(q=>q.kind!=='punct-ambiguu'||!q.heads?.includes(h.id)||q.items.length!==1))continue
		const pts=beyond.e.points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
		const mean=k=>pts.reduce((a,p)=>a+p[k],0)/pts.length
		out.push({source:s.id,target:t.id,head:h.id,ledger:ledger.t.id,stroke:beyond.t.id,x:mean(0),y:mean(1),
			supports:supports.map(z=>z.t.id).sort((a,b)=>a-b),edges:[u.id,v.id,ledger.e.id,...stack.map(z=>z.e.id)].sort((a,b)=>a-b)})
	}
	return out.filter(c=>!out.some(d=>d!==c&&(d.target===c.target||d.source===c.source||d.edges.some(i=>c.edges.includes(i))))).sort((a,b)=>a.source-b.source)
}
module.exports={ledgerPairs}
