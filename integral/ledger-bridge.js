'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const distinct=a=>[...new Set(a)]
const sorted=a=>[...a].sort((a,b)=>a-b)
const between=(x,a,b)=>(x-a)*(x-b)<0
const center=ps=>({x:ps.reduce((s,p)=>s+p[0],0)/ps.length,y:ps.reduce((s,p)=>s+p[1],0)/ps.length})
function bridges(ctx,im){
	const {g,r,rows,free}=ctx
	const anchors=r.heads.filter(h=>!h.stems.length&&!h.hollow&&!r.links.headStem.some(t=>t.headId===h.id))
	if(!anchors.length)return []
	const {byId,incident,ink,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const node=i=>g.nodes[i],u=i=>U(node(i)),v=i=>V(node(i))
	const leaf=i=>incident[i].length===1&&!node(i).masses.length
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const records=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.edges?.length&&!t.touches.stems.length&&
		t.edges.every(i=>!used.has(i))&&!r.signals.some(a=>a.kind!=='punct-ambiguu'&&a.items?.some(q=>q.kind===t.kind&&q.id===t.id)))
	const parts=records.flatMap(t=>{
		const es=t.edges.map(i=>byId.get(i)),path=chain(es)
		if(!path||!valid(es))return []
		const tips=[path[0],path.at(-1)]
		return [{id:t.id,es,path,tips}]
	})
	const floats=parts.filter(t=>t.es.length===1&&t.tips.every(leaf))
	const ports=new Map()
	for(const t of parts)for(const i of t.tips){
		if(!ports.has(i))ports.set(i,[])
		ports.get(i).push(t)
	}
	const lines=e=>e.lineIds.filter(i=>free(i)&&ink(i).includes(e))
	// Follow only continuations witnessed by the same sampled stroke.
	function arms(start,bridge){
		const out=[]
		function walk(i,route,es,vs){
			if(leaf(i)){
				out.push({start,tip:i,route,es,vs})
				return
			}
			for(const t of ports.get(i)||[]){
				if(t===bridge||route.includes(t.id))continue
				const seq=t.path[0]===i?t.path:[...t.path].reverse()
				if(seq.slice(1).some(j=>vs.includes(j)||bridge.tips.includes(j)))continue
				const next=seq.slice(1).map((j,k)=>t.es.find(e=>ends(e).includes(j)&&ends(e).includes(seq[k])))
				if(es.length&&!lines(es.at(-1)).some(k=>lines(next[0]).includes(k)))continue
				walk(seq.at(-1),[...route,t.id],[...es,...next],[...vs,...seq.slice(1)])
			}
		}
		walk(start,[],[],[start])
		return out
	}
	function stack(t,p,D){
		const supports=floats.filter(f=>[u(t.tip),U(p)].every(x=>between(x,...f.tips.map(u)))&&
			f.tips.every(i=>between(D(node(i)),D(node(t.tip)),D(p))))
		supports.sort((a,b)=>D(node(a.tips[0]))-D(node(b.tips[0])))
		if(!supports.length||supports.some((a,i)=>i&&Math.max(...supports[i-1].tips.map(j=>D(node(j))))>=Math.min(...a.tips.map(j=>D(node(j))))))return []
		return supports.map(t=>t.id)
	}
	const matches=[]
	for(const bridge of parts){
		if(bridge.es.length!==1||bridge.tips.some(leaf))continue
		const [bar]=bridge.es
		const carriers=lines(bar).filter(i=>ink(i).length===1)
		if(carriers.length!==1||bar.lineIds.some(i=>rows.has(i)))continue
		const sides=bridge.tips.map(j=>arms(j,bridge))
		for(const a of sides.flat())for(const b of sides.flat()){
			if(a.start===b.start||a.vs.some(i=>b.vs.includes(i)))continue
			const all=[bar,...a.es,...b.es]
			const labels=t=>t.vs.flatMap(i=>distinct(incident[i].filter(e=>!all.includes(e)).flatMap(e=>
				e.lineIds.filter(k=>rows.has(k)&&ink(k).includes(e)).map(k=>rows.get(k)))))
			const seq=labels(a)
			if(!seq.length||seq.join()!==labels(b).join()||distinct(seq).length!==seq.length)continue
			const staff=r.staves.find(s=>seq.every(row=>row.startsWith(s.id+'/')))
			if(!staff||!valid(all))continue
			const side=Math.sign(v(a.tip)-v(a.start)),D=p=>side*V(p)
			const order=staff.rows.map((_,i)=>staff.id+'/'+i)
			if(side>0)order.reverse()
			if(!side||seq.reverse().some((key,i)=>key!==order[i]))continue
			const [x,y]=[a,b].map(t=>t.vs.at(-2))
			const neighbors=incident[x].filter(e=>ends(e).includes(y)&&e.lineIds.some(k=>rows.get(k)===seq[0]&&ink(k).includes(e)))
			if(neighbors.length!==1||!valid(neighbors))continue
			const extensions=[a,b].map(t=>incident[t.start].filter(e=>!all.includes(e)&&valid([e])&&
				ends(e).some(i=>D(node(i))<D(node(t.start)))))
			if(extensions.some(es=>!es.length))continue
			const edge=side>0?staff.rows.at(-1):staff.rows[0]
			if([a,b].some(t=>D(node(t.tip))<=side*(edge.a+edge.b*u(t.tip))))continue
			for(const h of anchors){
				if(D(h)<=D(node(a.tip)))continue
				const source=g.edges.filter(e=>ends(e).every(leaf)&&[e.points,[...e.points].reverse()].some(ps=>{
					const p=center(ps)
					return p.x===h.x&&p.y===h.y
				}))
				if(source.length!==1||!valid(source))continue
				const left=stack(a,h,D)
				if(!left.length)continue
				for(const cross of parts.filter(t=>t.tips.every(leaf)&&t.es.length===2)){
					const joint=cross.path[1],arms=cross.es.map(e=>e.id)
					if(!between(u(b.tip),...cross.tips.map(u))||!between(u(joint),...cross.tips.map(u)))continue
					if(incident[joint].length!==3||!node(joint).through.some(p=>arms.every(i=>p.includes(i))))continue
					const [branch]=incident[joint].filter(e=>!cross.es.includes(e))
					const stroke=parts.find(t=>t.es.length===1&&t.es[0]===branch)
					if(!stroke||!ends(branch).some(leaf)||!valid([branch,...cross.es]))continue
					const tip=ends(branch).find(leaf)
					if(D(node(tip))<=D(node(joint))||D(node(joint))<=D(node(b.tip)))continue
					const right=stack(b,node(joint),D)
					if(left.length!==right.length||left.some(i=>right.includes(i)))continue
					const supports=[...left,...right,cross.id]
					const claims=r.signals.filter(t=>t.items?.some(q=>q.kind==='trăsătură'&&supports.includes(q.id)))
					if(claims.some(t=>t.kind!=='punct-ambiguu'||t.heads?.length!==1||t.heads[0]!==h.id||t.items.length!==1))continue
					const pack=(t,ledger)=>({start:t.start,tip:t.tip,records:t.route,edges:t.es.map(e=>e.id),lines:sorted(distinct(t.es.flatMap(lines))),ledger})
					matches.push({staff:staff.id,head:h.id,source:source[0].id,rows:seq,bridge:bridge.id,edge:bar.id,line:carriers[0],
						rowEdge:neighbors[0].id,extensions:extensions.map(es=>sorted(es.map(e=>e.id))),peer:stroke.id,joint,arms:[pack(a,left),pack(b,[...right,cross.id])]})
				}
			}
		}
	}
	const recordsOf=c=>[c.bridge,c.peer,...c.arms.flatMap(t=>[...t.records,...t.ledger])]
	return matches.filter(a=>!matches.some(b=>a!==b&&(a.head===b.head||recordsOf(a).some(i=>recordsOf(b).includes(i))))).sort((a,b)=>a.head-b.head)
}
module.exports={bridges}
