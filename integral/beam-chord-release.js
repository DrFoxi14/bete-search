'use strict'
const {evidence,chain}=require('./beam-lanes')
const {routes}=require('./ink-route')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const one=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const pixels=m=>m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
function releases(ctx,im){
	const {g,r,rows,free,isolated}=ctx
	const {byId,incident,ink,strokes}=evidence(ctx,im),route=routes(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const occupied=new Set(r.symbols.flatMap(s=>s.masses||[]))
	const clear=es=>es.length&&es.every(e=>!claimed.has(e.id))&&continuous(es,g.nodes,im)
	const solid=m=>!occupied.has(m.id)&&continuous([{a:0,b:0,points:pixels(m)}],[{pixels:[]}],im)
	const leaf=v=>incident[v].length===1&&!g.nodes[v].masses.length
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const through=(v,a,b)=>a!==b&&g.nodes[v].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const band=p=>r.staves.flatMap(t=>t.rows).filter(l=>V(p)>l.a+l.b*U(p)).length
	const options=[]
	// Require the row itself to continue through the crossing.
	function crossing(v,es,staff){
		const inside=incident[v].filter(e=>es.includes(e)),outside=incident[v].filter(e=>!es.includes(e))
		if(inside.length!==2||!through(v,...inside)||outside.length!==2||!through(v,...outside)||!clear(outside))return false
		return outside[0].lineIds.some(i=>rows.get(i)?.startsWith(staff+'/')&&outside[1].lineIds.some(j=>rows.get(j)===rows.get(i)))
	}
	function extensions(v,allowed){
		return distinct(incident[v].flatMap(e=>e.lineIds)).filter(free).flatMap(line=>{
			const path=route(line),es=path?path.edges.map(i=>byId.get(i)):ink(line)
			const nodes=chain(es)
			if(!nodes||!clear(es)||!allowed(nodes,es))return []
			if(nodes.at(-1)===v)nodes.reverse()
			return nodes[0]===v?[{line,nodes,edges:ids(es)}]:[]
		})
	}
	// The two strokes must bracket their own heads in the same exterior
	// space. Keep the distinction between graph incidence and pixel contact.
	function ledger(m,staff,flag){
		const st=r.staves.find(t=>t.id===staff)
		if(!st.rows.every(l=>V(m)<l.a+l.b*U(m))&&!st.rows.every(l=>V(m)>l.a+l.b*U(m)))return
		const candidates=[]
		for(const t of r.unexplained){
			if(t.kind!=='trăsătură'||t.class||!t.edges?.length||one(t.touches?.masses||[])!==m.id)continue
			if(r.signals.some(a=>a!==flag&&a.items?.some(b=>b.kind===t.kind&&b.id===t.id)))continue
			const line=one(t.lineIds.filter(free)),es=t.edges.map(i=>byId.get(i))
			if(line===undefined||!es.every(e=>e.lineIds.includes(line)&&clear([e])))continue
			const vs=distinct(es.flatMap(ends))
			if(!vs.every(i=>band(g.nodes[i])===band(m)&&g.nodes[i].masses.every(j=>j===m.id)))continue
			const arms=es.filter(e=>ends(e).some(v=>m.nodes.includes(v)))
			if(!arms.length||!arms.every(e=>ends(e).every(v=>m.nodes.includes(v)||leaf(v)||incident[v].some(a=>through(v,e,a)))))continue
			const low=Math.min(...vs.map(v=>U(g.nodes[v]))),high=Math.max(...vs.map(v=>U(g.nodes[v])))
			if(!(low<U(m)&&U(m)<high))continue
			const connected=continuous([...es,{a:es[0].a,b:es[0].b,points:pixels(m)}],g.nodes,im)
			if(!connected&&(!chain(es)||!clear(es)))continue
			candidates.push({id:t.id,line,edges:ids(es),connected,low,high})
		}
		return one(candidates)
	}
	function heads(s,near,far,tail,gate,end){
		const sign=Math.sign(U(g.nodes[gate])-U(g.nodes[tail]))
		const pos=p=>sign*U(p),u=v=>pos(g.nodes[v])
		const hs=r.heads.filter(h=>h.staff===s.staff&&!s.heads.includes(h.id)).sort((a,b)=>pos(a)-pos(b))
		const j=hs.findIndex(h=>pos(h)>u(tail))
		const left=hs[j-1],right=hs[j]
		if(!left||!right||!(u(tail)<u(gate)&&u(gate)<u(end)&&u(end)<pos(right)))return
		const outer=isolated.find(t=>t.staff===s.staff&&t.heads.length===1&&t.heads[0]===right.id)
		if(!outer||!outer.freePoint)return
		const tip=one(distinct(outer.lineIds.flatMap(ink).flatMap(ends)).filter(v=>at(v,outer.freePoint)&&leaf(v)))
		if(tip===undefined||!clear(incident[tip])||u(end)>=u(tip))return
		const flags=r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.length===1&&t.stems[0]===s.id)
		const flag=one(flags)
		if(!flag)return
		const source=one(flag.items.filter(t=>t.kind==='masă'))
		if(!source)return
		const first=g.masses[source.id]
		if(!first||!solid(first)||!(pos(left)<pos(first)&&pos(first)<pos(right)))return
		const touch=one(incident[tail].filter(e=>first.nodes.includes(other(e,tail))))
		if(!touch||!clear([touch]))return
		const choices=g.masses.filter(m=>m!==first&&m!==near&&m!==far&&pos(first)<pos(m)&&pos(m)<pos(right)&&band(m)===band(first)&&
			!r.heads.some(h=>h.x===m.x&&h.y===m.y)&&solid(m))
		const second=one(choices)
		if(!second||r.signals.some(t=>t!==flag&&t.items?.some(a=>a.kind==='masă'&&[first.id,second.id].includes(a.id))))return
		const ledgers=[ledger(first,s.staff,flag),ledger(second,s.staff,flag)]
		if(!ledgers.every(Boolean)||!ledgers.some(t=>t.connected))return
		const [a,b]=ledgers
		if(!(a.high<b.low||b.high<a.low))return
		return {ledgers,masses:[first.id,second.id],outer:outer.id,tip,touch:touch.id,flag:r.signals.indexOf(flag)}
	}
	for(const s of isolated){
		if(s.heads.length!==2||!s.headPoint||!s.freePoint||r.links.accidentalHead?.some(t=>s.heads.includes(t.headId)))continue
		const pair=r.heads.filter(h=>s.heads.includes(h.id))
		if(pair.length!==2||!pair.every(h=>h.stems.length===1&&h.stems[0]===s.id))continue
		const masses=pair.map(h=>one(g.masses.filter(m=>m.x===h.x&&m.y===h.y)))
		if(!masses.every(m=>m&&solid(m)))continue
		const near=one(masses.filter(m=>m.nodes.some(v=>at(v,s.headPoint))))
		if(!near)continue
		const far=masses.find(m=>m!==near)
		if(!far)continue
		const joint=one(near.nodes.filter(v=>far.nodes.includes(v)))
		if(joint===undefined)continue
		const bridge=one(incident[joint].filter(e=>far.nodes.includes(other(e,joint))&&e.lineIds.some(i=>s.lineIds.includes(i))))
		if(!bridge||!clear([bridge]))continue
		const port=other(bridge,joint),stem=distinct(s.lineIds.flatMap(ink)),vs=chain(stem)
		if(!vs||!clear(stem))continue
		if(at(vs.at(-1),s.freePoint))vs.reverse()
		const tail=vs[0],root=vs.at(-1)
		if(!at(tail,s.freePoint)||!at(root,s.headPoint)||!vs.slice(1,-1).every(v=>crossing(v,stem,s.staff)))continue
		for(const v of near.nodes.filter(v=>v!==joint&&v!==root)){
			for(const inner of extensions(v,()=>true))for(const outer of extensions(port,n=>leaf(n[0])||leaf(n.at(-1)))){
				const gate=inner.nodes.at(-1),end=outer.nodes.at(-1)
				if(!leaf(end)||inner.nodes.some(i=>outer.nodes.includes(i)))continue
				const rung=one(incident[gate].filter(e=>outer.nodes.slice(1,-1).includes(other(e,gate))))
				if(!rung)continue
				const base=other(rung,gate),row=incident[base].filter(e=>outer.edges.includes(e.id))
				if(row.length!==2||!through(base,...row))continue
				const body=one(strokes.filter(t=>t.edges.includes(rung.id)&&t.edges.some(i=>i!==rung.id)))
				if(!body)continue
				const es=body.edges.map(i=>byId.get(i)),path=chain(es)
				if(!path||!clear(es))continue
				if(path.at(-1)===base)path.reverse()
				if(path[0]!==base||path[1]!==gate||!leaf(path.at(-1)))continue
				const side=es.find(e=>e!==rung&&ends(e).includes(gate))
				if(!side||!through(gate,rung,side)||!path.slice(2,-1).every(i=>crossing(i,es,s.staff)))continue
				const line=one(rung.lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e))))
				if(line===undefined||[inner.line,outer.line].includes(line))continue
				const trunk=[{a:root,b:v,points:pixels(near)},bridge,...inner.edges.concat(outer.edges).map(i=>byId.get(i)),...es]
				if(!continuous(trunk,g.nodes,im))continue
				const proof=heads(s,near,far,tail,gate,end)
				if(!proof)continue
				options.push({...proof,anchor:s.id,heads:[near,far].map(m=>pair[masses.indexOf(m)].id),staff:s.staff,near:near.id,far:far.id,
					inner,primary:outer,line,shaft:ids(es),prior:ids(stem),base,gate,tail,root,port,bridge:bridge.id,headEnd:path.at(-1),
					crossings:[...vs.slice(1,-1),...path.slice(2,-1)]})
			}
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&([t.anchor,t.outer].some(i=>[c.anchor,c.outer].includes(i))||
		t.masses.some(i=>c.masses.includes(i))||[t.inner.line,t.primary.line,t.line].some(i=>[c.inner.line,c.primary.line,c.line].includes(i)))))
}
module.exports={releases}
