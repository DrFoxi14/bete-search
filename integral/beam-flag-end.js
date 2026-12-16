'use strict'
const {evidence,chain}=require('./beam-lanes')
const {routes}=require('./ink-route')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const one=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function flagEnds(ctx,im){
	const {g,r,rows,free,isolated}=ctx
	const {byId,incident,ink,strokes}=evidence(ctx,im),route=routes(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const occupied=new Set(r.symbols.flatMap(s=>s.masses||[]))
	for(const a of r.signals)for(const t of a.items||[])if(t.kind==='masă')occupied.add(t.id)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const clear=es=>es.length&&es.every(e=>!claimed.has(e.id))&&continuous(es,g.nodes,im)
	const leaf=v=>incident[v].length===1&&!g.nodes[v].masses.length
	const paired=(v,es)=>es.length===2&&g.nodes[v].through.some(pair=>es.every(e=>pair.includes(e.id)))
	const labels=e=>distinct(e.lineIds.map(i=>rows.get(i)).filter(Boolean))
	const options=[]
	function rowAt(v,es,staff){
		const sides=incident[v].filter(e=>!es.includes(e))
		const row=one(distinct(sides.flatMap(labels)))
		if(row?.startsWith(staff+'/')&&paired(v,sides)&&sides.every(e=>labels(e).includes(row))&&clear(sides))
			return {v,row,edges:ids(sides)}
	}
	// A resolved ink route can end on a row or continue to a free
	// terminal. Avoid interpreting branches seen only at a shared node.
	function shafts(staff){
		const out=[]
		for(const t of strokes){
			if(!t.lineIds?.length)continue
			for(const line of t.lineIds.filter(free)){
				const path=route(line)
				if(!path||!path.edges.every(i=>t.edges.includes(i)))continue
				const es=t.edges.map(i=>byId.get(i)),vs=chain(es)
				if(!vs||!clear(es)||!es.every(e=>e.lineIds.includes(line)))continue
				const sides=[]
				for(const v of vs.slice(1,-1)){
					const inside=incident[v].filter(e=>es.includes(e))
					if(incident[v].length===2)continue
					const a=rowAt(v,es,staff)
					if(!a||!paired(v,inside))break
					sides.push(a)
				}
				if(!sides.length||sides.length!==vs.slice(1,-1).filter(v=>incident[v].length!==2).length)continue
				for(const reverse of [false,true]){
					const order=reverse?vs.slice().reverse():vs
					const headEnd=order[0],tip=order.at(-1),crossings=reverse?sides.slice().reverse():sides.slice()
					const start=rowAt(headEnd,es,staff)
					if(start)crossings.unshift(start)
					else if(!leaf(headEnd))continue
					const rest=incident[tip].filter(e=>!es.includes(e))
					if(!rest.length||!rest.every(e=>e.lineIds.includes(line)&&clear([e])))continue
					const tails=rest.map(e=>other(e,tip))
					const stop=one(rest)&&rowAt(tails[0],rest,staff)
					if(stop)crossings.push(stop)
					else if(!tails.every(leaf))continue
					if(crossings.some((a,i)=>i&&crossings[i-1].row===a.row))continue
					out.push({line,shaft:ids(es),headEnd,tip,crossings,tails:ids(rest),start:start?.row||null})
				}
			}
		}
		return out
	}
	function heads(staff,body,between,side){
		const out=[],st=r.staves.find(t=>t.id===staff)
		const eligible=p=>between(p)&&side*(V(p)-V(g.nodes[body.headEnd]))>0
		if(!body.start){
			const row=Number(body.crossings[0].row.split('/')[1])+side
			for(const m of g.masses){
				if(!eligible(m)||occupied.has(m.id)||r.heads.some(h=>h.x===m.x&&h.y===m.y))continue
				const edges=distinct(m.nodes.flatMap(v=>incident[v])),arms=edges.filter(e=>labels(e).includes(staff+'/'+row))
				const inside=edges.filter(e=>!arms.includes(e))
				if(arms.length!==2||!inside.length||!inside.every(e=>ends(e).every(v=>m.nodes.includes(v))))continue
				if(!edges.every(e=>clear([e])))continue
				const points=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
				if(!continuous([{a:0,b:0,points}],[{pixels:[]}],im))continue
				const contact=arms.map(e=>one(ends(e).filter(v=>m.nodes.includes(v))))
				if(contact.some(v=>v===undefined))continue
				const us=contact.map(v=>U(g.nodes[v]))
				if(!(Math.min(...us)<U(m)&&U(m)<Math.max(...us)))continue
				out.push({x:m.x,y:m.y,mass:m.id,headEdges:ids(inside),rowEdges:ids(arms),
					rowConnected:continuous([...arms,{a:contact[0],b:contact[1],points}],g.nodes,im)})
			}
		}else{
			for(const t of strokes){
				const es=t.edges.map(i=>byId.get(i)),vs=chain(es)
				if(!vs||vs.length!==3||!leaf(vs[0])||!leaf(vs.at(-1)))continue
				const v=vs[1],p=g.nodes[v],arms=incident[v].filter(e=>!es.includes(e))
				if(!eligible(p)||!st.rows.every(l=>side*(V(p)-l.a-l.b*U(p))>0))continue
				if(!paired(v,es)||!paired(v,arms)||!arms.every(e=>leaf(other(e,v)))||!clear([...es,...arms]))continue
				const headLine=one(t.lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e))))
				const ledger=one(arms[0].lineIds.filter(i=>free(i)&&arms.every(e=>ink(i).includes(e))))
				if(headLine===undefined||ledger===undefined||headLine===ledger)continue
				const record=one(strokes.filter(a=>a.edges.length===arms.length&&arms.every(e=>a.edges.includes(e.id))))
				if(!record||record.class)continue
				const us=arms.map(e=>U(g.nodes[other(e,v)]))
				if(!(Math.min(...us)<U(p)&&U(p)<Math.max(...us)))continue
				out.push({x:p.x,y:p.y,headLine,headEdges:ids(es),ledger,arms:ids(arms),stroke:record.id,joint:v})
			}
		}
		return out
	}
	function traceStem(s){
		const es=distinct(s.lineIds.flatMap(ink)),vertices=distinct(es.flatMap(ends))
		const start=one(vertices.filter(v=>at(v,s.headPoint)))
		if(start===undefined)return
		const paths=[]
		for(const first of incident[start].filter(e=>es.includes(e))){
			let v=start,e=first
			const path=[],joints=[]
			while(e&&!path.includes(e)){
				path.push(e)
				v=other(e,v)
				if(at(v,s.freePoint)){
					if(clear(path))paths.push({edges:ids(path),joints})
					break
				}
				joints.push(v)
				e=one(incident[v].filter(t=>t!==e&&es.includes(t)&&paired(v,[e,t])))
			}
		}
		return one(paths)
	}
	const cache=new Map()
	for(const flag of r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.length===1&&t.items?.length)){
		const anchor=isolated.find(s=>s.id===flag.stems[0])
		if(!anchor?.freePoint||!anchor.headPoint||anchor.heads.length!==1)continue
		const parts=flag.items.map(a=>r.unexplained.find(t=>a.kind==='trăsătură'&&a.kind===t.kind&&t.id===a.id))
		if(parts.some(t=>!t?.edges?.length||t.class))continue
		const es=distinct(parts.flatMap(t=>t.edges.map(i=>byId.get(i)))),vs=chain(es)
		if(!vs||!clear(es))continue
		if(leaf(vs[0]))vs.reverse()
		const root=vs[0],end=vs.at(-1)
		if(leaf(root)||!leaf(end))continue
		const beam=one(es[0].lineIds.filter(i=>free(i)&&es.every(e=>e.lineIds.includes(i))&&ink(i).some(e=>es.includes(e))))
		if(beam===undefined)continue
		const leg=one(incident[root].filter(e=>!es.includes(e)&&e.lineIds.some(i=>anchor.lineIds.includes(i))&&
			(at(root,anchor.freePoint)||at(other(e,root),anchor.freePoint))))
		if(!leg||!clear([leg]))continue
		const staff=anchor.staff,sign=Math.sign(U(g.nodes[end])-U(g.nodes[root]))
		const pos=p=>sign*U(p),u=v=>pos(g.nodes[v])
		if(!vs.every((v,i)=>!i||u(vs[i-1])<u(v)))continue
		const side=Math.sign(V(point(anchor.headPoint))-V(point(anchor.freePoint)))
		const hs=r.heads.filter(h=>h.staff===staff).sort((a,b)=>pos(a)-pos(b))
		const j=hs.findIndex(h=>h.id===anchor.heads[0])
		if(j<0)continue
		const k=hs.findIndex((h,i)=>i>j&&pos(h)>u(end))
		if(k<0)continue
		const ss=hs.slice(j,k).map(h=>one(isolated.filter(s=>s.heads.length===1&&s.heads[0]===h.id)))
		if(ss.some(s=>!s?.freePoint||!s.headPoint))continue
		const order=s=>pos(point(s.freePoint))
		if(ss.some((s,i)=>i&&(order(s)<=order(ss[i-1])||order(s)>=u(end))))continue
		const between=p=>pos(hs[k-1])<pos(p)&&pos(p)<pos(hs[k])
		const intermediate=ss.slice(1).map(traceStem)
		if(intermediate.some(e=>!e))continue
		if(!cache.has(staff))cache.set(staff,shafts(staff))
		for(const body of cache.get(staff)){
			if(!(u(end)<u(body.tip)&&u(body.tip)<pos(hs[k]))||!between(g.nodes[body.headEnd]))continue
			if(side*(V(g.nodes[body.headEnd])-V(g.nodes[body.tip]))<=0)continue
			if(r.stems.some(s=>s.staff===staff&&!ss.includes(s)&&s.freePoint&&order(anchor)<order(s)&&order(s)<u(body.tip)))continue
			const witness=one(heads(staff,body,between,side))
			if(!witness)continue
			options.push({...body,...witness,staff,beam,track:ids(es),root,end,leg:leg.id,flag:r.signals.indexOf(flag),
				intermediate,anchor:anchor.id,members:ss.map(s=>s.id),index:ss.length,contact:at(root,anchor.freePoint)?'joint':'branch'})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.beam===c.beam||t.line===c.line||t.headEdges.some(i=>c.headEdges.includes(i))||t.members.some(i=>c.members.includes(i)))))
}
module.exports={flagEnds}
