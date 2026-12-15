'use strict'
const {evidence}=require('./beam-lanes')
const {cycle}=require('./accidental-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function returns(ctx,im){
	const {g,r,rows,free}=ctx,{incident,valid,ink,strokes}=evidence(ctx,im)
	const open=new Set(strokes.flatMap(t=>t.edges))
	const used=new Set(r.symbols.flatMap(s=>s.edges||[]))
	for(const t of r.unexplained)if(t.kind==='trăsătură'&&!strokes.includes(t)){
		for(const id of t.edges||[])used.add(id)
	}
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const u=i=>U(g.nodes[i]),v=i=>V(g.nodes[i])
	const bare=i=>!g.nodes[i].masses.length
	const leaf=i=>bare(i)&&incident[i].length===1
	const lane=(e,k)=>e.lineIds.some(i=>rows.get(i)===k)
	const lines=e=>e.lineIds.filter(i=>free(i)&&ink(i).includes(e))
	const available=e=>open.has(e.id)&&!used.has(e.id)&&e.a!==e.b&&valid([e])
	const results=[]
	// Two unclaimed branches continuing out of opposite roots of a
	// closed contour. Traverse subdivisions without consuming the row.
	function natural(root,link){
		const paths=[]
		for(const e of incident[root].filter(e=>e!==link&&available(e))){
			let w=other(e,root),last=e
			const es=[e]
			while(incident[w].length===2&&bare(w)){
				const next=incident[w].find(f=>f!==last)
				if(!next||!available(next)||es.includes(next))break
				es.push(next)
				w=other(next,w)
				last=next
			}
			if(w!==root&&bare(w))paths.push({w,es})
		}
		const options=[]
		for(const w of unique(paths.map(p=>p.w))){
			const routes=paths.filter(t=>t.w===w)
			if(routes.length!==2)continue
			const rim=routes.flatMap(t=>t.es)
			const arms=[root,w].map(i=>incident[i].filter(e=>available(e)&&leaf(other(e,i))&&
				lines(e).some(j=>rim.some(f=>ends(f).includes(i)&&f.lineIds.includes(j)))))
			if(arms.some(es=>es.length!==1))continue
			const es=[...rim,...arms.flat()],shape=cycle(es)
			if(!shape||shape.roots.length!==2||shape.tips.length!==2||!valid([...es,link]))continue
			const [a,b]=arms.map(([e],i)=>other(e,i?w:root))
			if((v(a)-v(root))*(v(b)-v(w))>=0)continue
			options.push({edges:ids(es),rim:ids(rim),roots:shape.roots,tips:shape.tips})
		}
		if(options.length===1)return options[0]
	}
	function heads(st,k,d,a,b){
		const last=k+2*d,row=st.id+'/'+last
		if(last!==0&&last!==st.rows.length-1)return
		const base=st.id+'/'+k
		const before=incident[a].filter(e=>lane(e,base)&&u(other(e,a))<u(a)&&valid([e]))
		const after=incident[b].filter(e=>lane(e,base)&&u(other(e,b))>u(b)&&valid([e]))
		if(before.length!==1||after.length!==1)return
		const lo=u(other(before[0],a)),hi=u(other(after[0],b))
		const band=m=>st.rows.filter(t=>V(m)>t.a+t.b*U(m)).length
		const exterior=m=>band(m)===(last===0?0:st.rows.length)
		const eligible=m=>lo<U(m)&&U(m)<u(a)&&m.nodes.length&&
			!r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id))&&
			!r.heads.some(h=>h.x===m.x&&h.y===m.y)&&r.unexplained.some(t=>t.id===m.id&&t.kind==='masă')
		const masses=g.masses.filter(eligible)
		const pairs=[]
		for(const head of masses.filter(exterior))for(const dot of masses){
			if(U(dot)<=U(head)||!dot.nodes.every(i=>head.nodes.includes(i)))continue
			const shared=unique(dot.nodes.flatMap(i=>incident[i])).filter(e=>ends(e).every(i=>dot.nodes.includes(i))&&lane(e,row))
			if(!shared.length||!valid(shared))continue
			const contact=head.nodes.filter(i=>!dot.nodes.includes(i)).flatMap(i=>incident[i].filter(e=>lane(e,row)))
			if(!contact.length)continue
			const runs=[head,dot].flatMap(m=>m.runs.map(([y,x,z])=>({a:m.nodes[0],b:m.nodes[0],points:[[x,y],[z,y]]})))
			if(!valid([...shared,...contact,...runs]))continue
			if(masses.some(t=>t!==head&&t!==dot&&t.nodes.some(i=>head.nodes.includes(i))))continue
			pairs.push({mass:head.id,dot:dot.id,shared:ids(shared)})
		}
		if(pairs.length!==1)return
		const options=[]
		for(const center of unique(st.rows[last].lineIds.flatMap(i=>ctx.edges.get(i).flatMap(ends)))){
			if(!bare(center)||u(center)<=u(a)||u(center)>=hi)continue
			const exits=incident[center].filter(e=>available(e)&&!lane(e,row))
			if(exits.length!==2||!valid(exits))continue
			const primitives=lines(exits[0]).filter(i=>lines(exits[1]).includes(i))
			if(primitives.length!==1)continue
			const links=exits.filter(e=>!leaf(other(e,center)))
			if(links.length!==1)continue
			const [link]=links,root=other(link,center)
			if(!bare(root)||u(root)<=U(g.masses.find(m=>m.id===pairs[0].dot))||u(root)>=u(center))continue
			const sign=natural(root,link)
			if(!sign||sign.roots.some(i=>u(i)>=u(center)))continue
			const bands=unique(sign.roots.map(i=>band(g.nodes[i]))).sort((a,b)=>a-b)
			if(!bands.includes(band(g.nodes[center]))||!bands.includes(last)||!bands.includes(last+1))continue
			sign.bands=bands
			if(r.heads.some(h=>h.staff===st.id&&U(h)>u(root)&&U(h)<=u(center)))continue
			options.push({...pairs[0],center,head:primitives[0],branch:ids(exits),sign})
		}
		if(options.length===1)return options[0]
	}
	// A partial beam and a staff row have identical endpoints but
	// different sampled carriers. The main beam closes a second cycle.
	for(const hook of g.edges){
		if(used.has(hook.id)||hook.a===hook.b||!hook.lineIds.some(i=>rows.has(i)))continue
		const [mid,b]=ends(hook).sort((x,y)=>u(x)-u(y))
		const shared=incident[mid].filter(e=>e!==hook&&other(e,mid)===b&&valid([e]))
		if(shared.length!==1)continue
		const [row]=shared
		const lanes=row.lineIds.filter(i=>rows.has(i)&&ink(i).includes(row)&&!ink(i).includes(hook)&&hook.lineIds.includes(i))
		const bars=lines(hook).filter(i=>!row.lineIds.includes(i))
		if(lanes.length!==1||bars.length!==1)continue
		const laneId=rows.get(lanes[0]),[staff,k]=laneId.split('/').map(Number)
		const st=r.staves.find(s=>s.id===staff)
		const joins=incident[mid].filter(e=>other(e,mid)!==b&&lane(e,laneId)&&valid([e]))
		if(joins.length!==1)continue
		const [join]=joins,a=other(join,mid)
		if(u(a)>=u(mid)||![a,mid,b].every(bare))continue
		function shafts(i){
			const opts=[]
			for(const tail of incident[i].filter(e=>available(e)&&leaf(other(e,i)))){
				for(const top of incident[i].filter(e=>e!==tail&&available(e)&&bare(other(e,i)))){
					const line=lines(tail).filter(j=>lines(top).includes(j))
					if(line.length!==1||!valid([tail,top]))continue
					const start=other(tail,i),tip=other(top,i)
					if((v(start)-v(i))*(v(tip)-v(i))>=0)continue
					opts.push({line:line[0],start,tip,tail,top})
				}
			}
			return opts
		}
		for(const l of shafts(a))for(const h of shafts(b)){
			const d=Math.sign(v(l.start)-v(a))
			if(d!==Math.sign(v(h.start)-v(b)))continue
			const links=incident[l.tip].filter(e=>other(e,l.tip)===h.tip&&available(e))
			if(links.length!==1)continue
			const [link]=links,main=lines(link)
			if(main.length!==1||unique([l.line,h.line,main[0],bars[0]]).length!==4)continue
			const es=[l.top,l.tail,h.top,h.tail,link,join,row,hook]
			if(!valid(es))continue
			const matched=heads(st,k,d,a,b)
			if(matched)results.push({staff,line:l.line,peer:h.line,start:l.start,x:l.tip,b:h.start,z:h.tip,
				main:main[0],mainEdge:link.id,stub:{line:bars[0],edge:hook.id},heads:matched,circuit:ids(es)})
		}
	}
	return results.filter(c=>!results.some(t=>t!==c&&(t.line===c.line||t.peer===c.peer||t.heads.mass===c.heads.mass||t.heads.center===c.heads.center)))
}
module.exports={returns}
