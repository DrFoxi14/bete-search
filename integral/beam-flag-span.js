'use strict'
const {evidence,chain}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const one=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function flagSpans(ctx,im){
	const {g,r,rows,free,isolated}=ctx
	const {byId,incident,ink,strokes}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const clear=es=>es.length&&es.every(e=>!claimed.has(e.id))&&continuous(es,g.nodes,im)
	const leaf=v=>incident[v].length===1&&!g.nodes[v].masses.length
	const through=(v,a,b)=>g.nodes[v].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id))
	const options=[]
	// Remove no staff pixels. Both paths at a crossing need their own exits.
	function freeArms(staff){
		const out=[]
		for(const t of strokes){
			const es=t.edges.map(i=>byId.get(i)),vs=chain(es)
			if(!vs||!vs.slice(1,-1).length||!leaf(vs[0])||!leaf(vs.at(-1))||!clear(es))continue
			const line=one(t.lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e))))
			if(line===undefined)continue
			const sides=[]
			for(const v of vs.slice(1,-1)){
				const a=incident[v].filter(e=>es.includes(e)),b=incident[v].filter(e=>!es.includes(e))
				if(a.length!==2||b.length!==2||!through(v,...a)||!through(v,...b)||!clear(b))break
				const labels=distinct(b.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
				if(labels.length!==1||!labels[0].startsWith(staff+'/')||!b.every(e=>e.lineIds.some(i=>rows.get(i)===labels[0])))break
				sides.push({v,row:labels[0],edges:ids(b)})
			}
			if(sides.length!==vs.length-2||new Set(sides.map(t=>t.row)).size!==sides.length)continue
			out.push({line,shaft:ids(es),sides,ends:[vs[0],vs.at(-1)]})
		}
		return out
	}
	// The mass must join two independently supported arms, one on each side.
	function ledgers(staff){
		const out=[],st=r.staves.find(t=>t.id===staff)
		for(const t of strokes){
			if(t.class||t.touches?.masses?.length!==1)continue
			const m=g.masses[t.touches.masses[0]]
			if(!m||r.symbols.some(s=>s.masses?.includes(m.id))||r.heads.some(h=>h.x===m.x&&h.y===m.y))continue
			if(r.signals.some(a=>a.items?.some(b=>b.kind==='masă'&&b.id===m.id)))continue
			if(!st.rows.every(l=>V(m)<l.a+l.b*U(m))&&!st.rows.every(l=>V(m)>l.a+l.b*U(m)))continue
			const es=t.edges.map(i=>byId.get(i)),line=one(t.lineIds.filter(free))
			if(line===undefined||!es.every(e=>ink(line).includes(e)&&clear([e])))continue
			const tips=distinct(es.flatMap(ends).filter(leaf))
			if(tips.length!==2||!es.every(e=>ends(e).some(v=>m.nodes.includes(v))))continue
			const us=tips.map(v=>U(g.nodes[v]))
			if(!(Math.min(...us)<U(m)&&U(m)<Math.max(...us)))continue
			const points=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
			if(!continuous([...es,{a:tips[0],b:tips[1],points}],g.nodes,im))continue
			out.push({mass:m.id,ledger:line,stroke:t.id,arms:ids(es)})
		}
		return out
	}
	for(const signal of r.signals.filter(t=>t.kind==='punte-deschisă'&&t.stems.length===2&&t.near?.length===1)){
		for(const flag of r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems.length===1&&signal.stems.includes(t.stems[0]))){
			const parts=flag.items.map(a=>r.unexplained.find(t=>a.kind==='trăsătură'&&t.kind===a.kind&&t.id===a.id))
			if(parts.some(t=>!t?.edges?.length||t.class))continue
			const es=distinct(parts.flatMap(t=>t.edges.map(i=>byId.get(i)))),vs=chain(es)
			if(!vs||!leaf(vs[0])||!leaf(vs.at(-1))||!clear(es))continue
			const beam=one(es[0].lineIds.filter(i=>free(i)&&ink(i).length===es.length&&es.every(e=>ink(i).includes(e))))
			if(beam===undefined)continue
			const anchor=isolated.find(s=>s.id===flag.stems[0]),near=isolated.find(s=>s.id===signal.near[0])
			const far=isolated.find(s=>s.id===signal.stems.find(i=>i!==flag.stems[0]))
			if(!anchor?.freePoint||!near?.freePoint||!far?.freePoint||near.staff!==anchor.staff||far.staff!==anchor.staff)continue
			const staff=anchor.staff,joint=one(vs.slice(1,-1).filter(v=>at(v,anchor.freePoint)))
			if(joint===undefined)continue
			const sign=Math.sign(U(point(far.freePoint))-U(point(near.freePoint)))
			const pos=p=>sign*U(p),u=v=>pos(g.nodes[v]),order=s=>pos(point(s.freePoint))
			if(u(vs[0])>u(vs.at(-1)))vs.reverse()
			if(!vs.every((v,i)=>!i||u(vs[i-1])<u(v)))continue
			if(!(u(vs[0])<order(near)&&order(near)<u(joint)&&u(vs.at(-1))<order(far)))continue
			const ss=r.stems.filter(s=>s.staff===staff&&s.freePoint&&order(s)>=order(near)&&order(s)<=order(far)).sort((a,b)=>order(a)-order(b))
			if(ss[1]!==anchor||!ss.every(s=>isolated.includes(s)&&s.heads.length===1&&s.headPoint))continue
			const heads=ss.map(s=>r.heads.find(h=>h.id===s.heads[0]))
			if(!heads.every((h,i)=>h&&h.stems.length===1&&(!i||pos(heads[i-1])<pos(h))))continue
			if(r.heads.some(h=>h.staff===staff&&pos(heads[0])<=pos(h)&&pos(h)<=pos(heads.at(-1))&&!heads.includes(h)))continue
			const ports=ss.map(s=>one(distinct(s.lineIds.flatMap(ink).flatMap(ends)).filter(v=>at(v,s.freePoint))))
			if(ports.some(v=>v===undefined)||!leaf(ports.at(-1)))continue
			const legs=ports.map((v,i)=>one(incident[v].filter(e=>!es.includes(e)&&e.lineIds.some(j=>ss[i].lineIds.includes(j))&&clear([e]))))
			if(legs.some(e=>!e))continue
			const witnesses=ledgers(staff)
			for(const a of freeArms(staff)){
				const [headEnd,tip]=a.ends.slice().sort((i,j)=>(V(g.nodes[i])-V(g.nodes[j]))*Math.sign(V(point(anchor.freePoint))-V(point(anchor.headPoint))))
				const index=ss.findIndex(s=>order(s)>u(tip))
				if(index<=1||index===ss.length-1||!(order(ss[index-1])<u(tip)))continue
				const between=p=>pos(heads[index-1])<pos(p)&&pos(p)<pos(heads[index])
				if(!between(g.nodes[headEnd]))continue
				const w=one(witnesses.filter(t=>between(g.masses[t.mass])))
				if(!w)continue
				const m=g.masses[w.mass],side=Math.sign(V(g.nodes[tip])-V(g.nodes[headEnd]))
				if(side*(V(g.nodes[headEnd])-V(m))<=0)continue
				const track=ids(es)
				options.push({staff,beam,track,flag:r.signals.indexOf(flag),anchor:anchor.id,joint,ports,legs:ids(legs),members:ss.map(s=>s.id),
					index,headEnd,tip,...a,...w})
			}
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.beam===c.beam||t.line===c.line||t.mass===c.mass||t.members.some(i=>c.members.includes(i)))))
}
module.exports={flagSpans}
