'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const unique=a=>[...new Set(a)]
function borders(ctx,im){
	const {g,r,rows,free,edges}=ctx,w=evidence(ctx,im)
	const {incident,byId,ink,strokes,valid}=w,out=[]
	const U=v=>g.nodes[v].x*r.frame.d[0]+g.nodes[v].y*r.frame.d[1]
	const V=v=>g.nodes[v].x*r.frame.n[0]+g.nodes[v].y*r.frame.n[1]
	const has=(e,lane)=>e.lineIds.some(i=>rows.get(i)===lane)
	const supports=(b,v)=>b.lineIds.some(i=>ink(i).some(e=>ends(e).includes(v)&&valid([e])))
	const unclaimed=new Set(strokes.flatMap(t=>t.edges))
	// A terminal stroke crossing a row. Its two sides may themselves
	// branch. The other incident edges must carry the row through it.
	function candidates(lane){
		const found=[]
		for(const [v,es] of incident.entries()){
			if(g.nodes[v].masses.length||!es.some(e=>has(e,lane)))continue
			const leaves=es.filter(e=>unclaimed.has(e.id)&&incident[other(e,v)].length===1&&!g.nodes[other(e,v)].masses.length)
			const through=es.filter(e=>!leaves.includes(e))
			if(through.length!==2||through.some(e=>!has(e,lane))||!valid(es))continue
			const lines=unique(leaves.flatMap(e=>e.lineIds.filter(free)))
			if(lines.length!==1||!leaves.every(e=>e.lineIds.includes(lines[0])))continue
			const ys=leaves.map(e=>V(other(e,v))-V(v))
			if(!ys.some(y=>y>0)||!ys.some(y=>y<0))continue
			if(r.heads.some(h=>h.lineId===lines[0]||at(g.nodes[v],[h.x,h.y])))continue
			found.push({center:v,head:lines[0],branch:leaves.map(e=>e.id).sort((a,b)=>a-b)})
		}
		return found
	}
	// Between staves, a detached transverse stroke spans both the mass
	// and a shaft endpoint. Follow the succession of two-ended branches
	// on that shaft up to its first crossing of the neighbouring staff.
	function neighbour(port,staff){
		const m=g.masses.find(t=>t.id===port.mass)
		const u=m.x*r.frame.d[0]+m.y*r.frame.d[1],v=m.x*r.frame.n[0]+m.y*r.frame.n[1]
		const dir=Math.sign(v-V(port.cross))
		const staffOrder=r.staves.filter(s=>s.rows.length).map(s=>({id:s.id,y:s.rows[0].a+s.rows[0].b*u})).sort((a,b)=>a.y-b.y)
		const next=staffOrder[staffOrder.findIndex(t=>t.id===staff)+dir]?.id
		if(next===undefined)return []
		const spans=(e,x)=>(U(e.a)-x)*(U(e.b)-x)<0
		const gaps=strokes.filter(t=>t.edges.length===1).map(t=>byId.get(t.edges[0])).filter(e=>
			ends(e).every(w=>incident[w].length===1&&!g.nodes[w].masses.length&&(V(w)-v)*dir>0)&&spans(e,u)&&valid([e]))
		const options=[]
		for(const t of strokes){
			const crossed=t.touches?.rows
			if(!crossed||crossed.length<2||crossed.some(([i])=>i!==next))continue
			const es=t.edges.map(i=>byId.get(i)),path=chain(es)
			if(!path||!valid(es))continue
			const lines=es[0].lineIds.filter(i=>free(i)&&es.every(e=>e.lineIds.includes(i)))
			if(lines.length!==1)continue
			for(const vs of [path,[...path].reverse()]){
				const start=vs[0]
				if(incident[start].length!==1)continue
				const first=vs.findIndex(w=>incident[w].some(e=>!es.includes(e)&&crossed.some(l=>has(e,l.join('/')))))
				if(first<3)continue
				const steps=vs.slice(1,first).map(w=>incident[w].filter(e=>!es.includes(e)))
				if(!steps.every((pair,i)=>pair.length===2&&valid(pair)&&pair.every(e=>unclaimed.has(e.id)&&incident[other(e,vs[i+1])].length===1)&&
					pair[0].lineIds.some(j=>free(j)&&j!==lines[0]&&pair[1].lineIds.includes(j))))continue
				for(const gap of gaps){
					if(!spans(gap,U(start))||!ends(gap).every(w=>(V(start)-V(w))*dir>0))continue
					options.push({line:lines[0],staff:next,start,tip:vs.at(-1),owner:port.owner,gap:gap.id,
						shaft:es.map(e=>e.id).sort((a,b)=>a-b),steps:steps.flat().map(e=>e.id).sort((a,b)=>a-b)})
				}
			}
		}
		return options
	}
	function flag(n){
		const es=n.shaft.map(i=>byId.get(i)),path=chain(es)
		if(path[0]===n.tip)path.reverse()
		const back=incident[n.tip].filter(e=>!es.includes(e)&&unclaimed.has(e.id))
		if(back.length!==1)return
		const join=other(back[0],n.tip)
		const hooks=[]
		for(const t of strokes){
			const arm=t.edges.map(i=>byId.get(i)),route=chain(arm)
			if(!route||![route[0],route.at(-1)].includes(join)||arm.includes(back[0]))continue
			if(route[0]!==join)route.reverse()
			if(incident[route.at(-1)].length!==1||!valid([...arm,...back]))continue
			const crossed=route.slice(0,-1).map((w,k)=>incident[w].find(e=>other(e,w)===path[path.length-2-k]&&
				e.lineIds.some(i=>rows.get(i)?.startsWith(n.staff+'/'))&&valid([e])))
			if(crossed.length<2||!crossed.every(Boolean))continue
			const items=strokes.filter(t=>t.edges.some(i=>[...back,...arm].some(e=>e.id===i)))
			if(!items.every(t=>t.edges.every(i=>[...back,...arm].includes(byId.get(i)))))continue
			hooks.push({items:items.map(t=>t.id).sort((a,b)=>a-b),edges:[...arm,...back,...crossed].map(e=>e.id).sort((a,b)=>a-b)})
		}
		if(hooks.length===1)return hooks[0]
	}
	for(const group of r.beamGroups){
		const bars=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
		if(bars.length!==2||bars.some(b=>!b.stems.every(i=>group.includes(i))))continue
		const ss=r.stems.filter(s=>group.includes(s.id))
		if(!ss.length||ss.some(s=>s.staff!==ss[0].staff||s.lineIds.length!==1))continue
		const staff=ss[0].staff,st=r.staves.find(t=>t.id===staff)
		if(!st)continue
		const reversed=[]
		for(const s of ss.filter(s=>s.heads.length===1&&s.beams.length===1)){
			const h=r.heads.find(h=>h.id===s.heads[0])
			if(!h||h.stems.length!==1||!r.links.headStem.some(a=>a.headId===h.id&&a.stemId===s.id)||r.links.accidentalHead.some(a=>a.headId===h.id))continue
			const ms=g.masses.filter(m=>m.x===h.x&&m.y===h.y&&m.nodes.some(v=>at(g.nodes[v],s.headPoint)))
			if(ms.length!==1)continue
			const [m]=ms
			const touched=bars.filter(b=>m.nodes.some(v=>supports(b,v)))
			if(touched.length!==1)continue
			const sites=unique(edges.get(s.lineId).flatMap(ends))
			const start=sites.find(v=>at(g.nodes[v],s.freePoint)),tip=sites.find(v=>at(g.nodes[v],s.headPoint))
			if(start===undefined||tip===undefined||g.nodes[start].masses.length)continue
			const cross=incident[start].filter(e=>e.lineIds.includes(s.lineId))
			if(cross.length!==1||!valid(cross))continue
			reversed.push({stem:s.id,owner:h.id,mass:m.id,start,tip,line:s.lineId,cross:other(cross[0],start),bar:touched[0].id})
		}
		if(reversed.length!==2)continue
		const returning=reversed.filter(p=>!bars.find(b=>b.id===p.bar).stems.includes(p.stem))
		if(returning.length!==1)continue
		const [outer]=returning,far=reversed.find(p=>p!==outer)
		if(outer.bar!==far.bar)continue
		const back=bars.find(b=>b.id===outer.bar),front=bars.find(b=>b!==back)
		for(const t of strokes){
			const shaft=t.edges.map(i=>byId.get(i)),path=chain(shaft)
			if(!path||path.some(v=>g.nodes[v].masses.length)||!valid(shaft))continue
			const lines=shaft[0].lineIds.filter(i=>free(i)&&shaft.every(e=>e.lineIds.includes(i)))
			if(lines.length!==1)continue
			const [line]=lines
			for(const vs of [path,[...path].reverse()]){
				const [start,cross]=vs,tip=vs.at(-1)
				if(incident[start].length!==1)continue
				const join=incident[cross].find(e=>other(e,cross)===outer.cross&&e.lineIds.includes(line)&&e.lineIds.includes(outer.line))
				if(!join||!valid([join]))continue
				const lane=join.lineIds.map(i=>rows.get(i)).find(l=>l===staff+'/0'||l===staff+'/'+(st.rows.length-1))
				if(!lane||!incident[far.cross].some(e=>has(e,lane)))continue
				const contacts=[]
				for(const b of [front,back]){
					const sites=vs.filter(v=>supports(b,v)&&incident[v].some(e=>!shaft.includes(e)&&b.lineIds.some(i=>ink(i).includes(e))))
					if(sites.length===1)contacts.push(sites[0])
				}
				if(contacts.length!==2||vs.indexOf(contacts[0])>=vs.indexOf(contacts[1]))continue
				const mass=g.masses.find(m=>m.id===outer.mass)
				const reach=incident[contacts[1]].filter(e=>mass.nodes.includes(other(e,contacts[1]))&&back.lineIds.some(i=>ink(i).includes(e)))
				if(reach.length!==1||!valid(reach))continue
				const first=incident[contacts[0]].filter(e=>edges.get(outer.line).some(f=>ends(f).includes(other(e,contacts[0])))&&front.lineIds.some(i=>ink(i).includes(e)))
				if(first.length!==1||!valid(first))continue
				const ports=[outer,{line,start,cross,tip},far]
				const ordered=ports.slice().sort((a,b)=>U(a.cross)-U(b.cross))
				if(ordered[1]!==ports[1]||unique(ordered.map(p=>U(p.cross))).length!==ports.length)continue
				const matches=[]
				for(const k of st.rows.keys()){
					const row=staff+'/'+k
					if(row===lane)continue
					const heads=candidates(row)
					const options=ordered.map(p=>{
						const peers=incident[p.cross].filter(e=>has(e,lane)&&!ends(e).includes(p.start)&&!shaft.includes(e))
						if(!peers.every(e=>valid([e])))return []
						const bounds=peers.map(e=>U(other(e,p.cross))).sort((a,b)=>a-b)
						if(bounds.length!==2)return []
						return heads.filter(h=>bounds[0]<U(h.center)&&U(h.center)<bounds[1]&&(V(h.center)-V(p.cross))*(V(p.tip)-V(p.cross))<0)
					})
					function assign(parts){
						if(matches.length>1)return
						const i=parts.length
						if(i===ordered.length){
							const near=parts.find(p=>p.stem===outer.stem)
							if(incident[near.center].some(e=>other(e,near.center)===parts[1].center&&has(e,row)))matches.push({row,parts})
							return
						}
						for(const h of options[i]){
							if(parts.some(p=>p.head===h.head||U(p.center)>=U(h.center)))continue
							assign([...parts,{...ordered[i],...h}])
						}
					}
					assign([])
				}
				if(matches.length!==1)continue
				const otherStaff=neighbour(far,staff)
				if(otherStaff.length!==1||neighbour(outer,staff).length)continue
				const [n]=otherStaff
				const ids=new Set([n.gap,...n.steps])
				const ledgers=strokes.filter(t=>t.edges.every(i=>ids.has(i)))
				if(unique(ledgers.flatMap(t=>t.edges)).length!==ids.size)continue
				const merged=strokes.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.length===1&&t.ledgerHeads[0]===n.owner&&
					t.edges.every(i=>ends(byId.get(i)).every(v=>g.nodes[v].masses.includes(far.mass)))&&
					t.edges.some(i=>ends(byId.get(i)).some(v=>supports(back,v))))
				out.push({...matches[0],neighbour:n,flag:flag(n),ledgers:ledgers.map(t=>t.id).sort((a,b)=>a-b),merged:merged.map(t=>t.id).sort((a,b)=>a-b),staff,front:front.id,back:back.id,outer:outer.stem,
					shaft:t.edges.slice().sort((a,b)=>a-b),contacts,join:join.id,reach:reach[0].id,first:first[0].id})
			}
		}
	}
	return out.filter(c=>!out.some(d=>c!==d&&(c.front===d.front||c.parts.some(p=>d.parts.some(q=>q.head===p.head||q.line===p.line)))))
}
module.exports={borders}
