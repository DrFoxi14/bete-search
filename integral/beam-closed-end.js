'use strict'
const {evidence,chain}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const one=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function closedEnds(ctx,im){
	const {g,r,free,isolated}=ctx,{byId,incident,ink,valid,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const leaf=v=>incident[v].length===1&&!g.nodes[v].masses.length
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const options=[]
	function tracks(m,h){
		const out=[]
		for(const t of strokes.filter(t=>!t.class&&t.touches.heads.includes(h.id))){
			const es=t.edges.map(i=>byId.get(i)),vs=chain(es)
			if(!vs||!valid(es))continue
			if(m.nodes.includes(vs.at(-1)))vs.reverse()
			if(!m.nodes.includes(vs[0])||vs.slice(1).some(v=>m.nodes.includes(v)))continue
			const line=one(t.lineIds.filter(i=>free(i)&&ink(i).length===es.length&&ink(i).every(e=>es.includes(e))))
			if(line!=null)out.push({line,vs,es})
		}
		return out
	}
	function fork(s){
		const tip=one(g.nodes.filter(n=>at(n.id,s.freePoint)&&leaf(n.id)))
		if(!tip)return
		const shaft=incident[tip.id][0],side=Math.sign(V(tip)-V({x:s.headPoint[0],y:s.headPoint[1]}))
		if(!shaft.lineIds.some(i=>s.lineIds.includes(i)))return
		const out=[]
		for(const n of g.nodes){
			const es=incident[n.id]
			if(es.length!==3||n.through.length!==1||side*(V(n)-V(tip))<=0)continue
			if(es.some(e=>!leaf(other(e,n.id))||!e.lineIds.every(free)))continue
			const arms=es.filter(e=>n.through[0].includes(e.id)),leg=one(es.filter(e=>!arms.includes(e)))
			if(!leg||arms.length!==2)continue
			const [a,b]=arms.map(e=>U(g.nodes[other(e,n.id)]))
			if((U(tip)-a)*(U(tip)-b)>=0||side*(V(g.nodes[other(leg,n.id)])-V(n))<=0)continue
			if(!valid(es))continue
			const pts=leg.points.slice().sort(([x,y],[u,v])=>x-u||y-v)
			const mean=k=>pts.reduce((a,p)=>a+p[k],0)/pts.length
			out.push({x:mean(0),y:mean(1),leg,arms,shaft,root:n.id})
		}
		return one(out)
	}
	for(const bridge of r.signals.filter(t=>t.kind==='punte-deschisă'&&t.near?.length===1)){
		const s=isolated.find(t=>t.id===bridge.near[0])
		const members=bridge.stems.map(i=>isolated.find(t=>t.id===i))
		if(!s||s.heads.length!==1||members.some(t=>!t||t.staff!==s.staff||!t.heads.length))continue
		const h=r.heads.find(t=>t.id===s.heads[0])
		if(!h||one(h.stems)!==s.id||!s.headPoint||!s.freePoint||new Set(members).size!==members.length||members.includes(s))continue
		if(members.some(t=>t.heads.some(i=>one(r.heads.find(q=>q.id===i)?.stems||[])!==t.id)))continue
		const m=one(g.masses.filter(t=>t.x===h.x&&t.y===h.y))
		if(!m||r.symbols.some(t=>t.masses?.includes(m.id))||r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id)))continue
		const paths=tracks(m,h)
		const a=one(paths.filter(t=>at(t.vs[0],s.headPoint)&&leaf(t.vs.at(-1))))
		const b=one(paths.filter(t=>!at(t.vs[0],s.headPoint)&&!leaf(t.vs.at(-1))))
		if(!a||!b||a.vs.length!==members.length+1||b.vs.length!==a.vs.length||a.vs.some(v=>b.vs.includes(v)))continue
		const face=one(r.signals.filter(t=>t.kind==='umplere-ambiguă'&&t.heads?.includes(h.id)).flatMap(t=>t.faces||[])
			.map(i=>g.faces[i]).filter(f=>f.boundary.masses.includes(m.id)&&[a,b].every(t=>t.es.some(e=>f.boundary.edges.includes(e.id)))))
		if(!face)continue
		const points=m.runs.flatMap(([y,l,r])=>Array.from({length:r-l+1},(_,i)=>[l+i,y]))
		const rim=face.boundary.edges.map(i=>byId.get(i)).filter(e=>ends(e).every(v=>m.nodes.includes(v)))
		if(!rim.every(e=>valid([e]))||!continuous([...rim,{a:a.vs[0],b:b.vs[0],points}],g.nodes,im))continue
		const cross=[],order=[s],proof=[]
		for(let i=1;i<a.vs.length-1;i++){
			const v=a.vs[i],w=b.vs[i]
			const link=one(incident[v].filter(e=>ends(e).includes(w)))
			const arm=one(incident[v].filter(e=>e!==link&&!a.es.includes(e)))
			if(!link||!arm||!valid([link,arm]))break
			const t=one(members.filter(t=>t.lineIds.some(j=>arm.lineIds.includes(j))&&(at(v,t.freePoint)||at(w,t.freePoint))))
			if(!t||order.includes(t))break
			cross.push(link)
			proof.push(arm)
			order.push(t)
		}
		const far=one(members.filter(t=>!order.includes(t)))
		if(!far||!cross.length)continue
		const rail=b.vs.at(-1),tail=[]
		let v=rail,prev=b.es.find(e=>ends(e).includes(v))
		while(!at(v,far.freePoint)&&incident[v].length===2){
			const e=incident[v].find(t=>t!==prev)
			if(!e||tail.includes(e)||!e.lineIds.some(i=>far.lineIds.includes(i)))break
			tail.push(e)
			prev=e
			v=other(e,v)
		}
		if(!at(v,far.freePoint)||!valid([...b.es,...tail]))continue
		order.push(far)
		const f=fork(s)
		if(!f)continue
		const all=distinct([...rim,...a.es,...b.es,...cross,...proof,...tail,f.shaft,f.leg,...f.arms])
		if(all.some(e=>taken.has(e.id)||!valid([e])))continue
		const records=strokes.filter(t=>t.edges.some(i=>all.includes(byId.get(i))))
		if(records.some(t=>t.class||!t.edges.every(i=>all.includes(byId.get(i)))))continue
		const ledger=one(records.filter(t=>t.edges.length===f.arms.length&&f.arms.every(e=>t.edges.includes(e.id))))
		const head=one(records.filter(t=>one(t.edges)===f.leg.id))
		if(!ledger||!head)continue
		if(a.line===b.line)continue
		options.push({members:order.map(t=>t.id),head:h.id,mass:m.id,face:face.id,root:f.root,x:f.x,y:f.y,
			ledger:ledger.id,stroke:head.id,records:ids(records),lines:[a.line,b.line],tracks:[ids(a.es),ids(b.es)],
			cross:cross.map(e=>e.id),tail:ids(tail),edges:ids(all)})
	}
	return options.filter(c=>!options.some(t=>t!==c&&t.edges.some(i=>c.edges.includes(i)))).sort((a,b)=>a.head-b.head)
}
module.exports={closedEnds}
