'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
function bundles(ctx,im){
	const {g,r,edges,free,rows}=ctx
	const {incident,byId,ink,valid,strokes}=evidence(ctx,im)
	const open=new Set(strokes.flatMap(t=>t.edges))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const u=i=>U(g.nodes[i]),v=i=>V(g.nodes[i])
	const bare=i=>!g.nodes[i].masses.length
	const leaf=i=>bare(i)&&incident[i].length===1
	const lane=(e,k)=>e.lineIds.some(i=>rows.get(i)===k)
	const options=[]
	// A head branch can end in a fork. Its only contact with the rest
	// of the graph is a staff crossing. Order candidates by that contact.
	function branches(staff,k,side,lo,hi){
		const found=[]
		for(const [center,es] of incident.entries()){
			if(!bare(center)||u(center)<=lo||u(center)>=hi)continue
			const arms=es.filter(e=>open.has(e.id))
			const through=es.filter(e=>!arms.includes(e))
			if(!arms.length||through.length!==2||!valid(es))continue
			const shared=through[0].lineIds.map(i=>rows.get(i)).filter(l=>l&&lane(through[1],l))
			if(!shared.some(l=>l.startsWith(staff+'/')&&(Number(l.split('/')[1])-k)*side<0))continue
			const lines=arms[0].lineIds.filter(i=>free(i)&&arms.every(e=>ink(i).includes(e)))
			if(lines.length!==1)continue
			const [head]=lines
			if(r.heads.some(h=>h.lineId===head||at(g.nodes[center],[h.x,h.y])))continue
			const branch=ink(head).filter(e=>open.has(e.id))
			const sites=unique(branch.flatMap(ends))
			if(!sites.every(i=>bare(i)&&(i===center||incident[i].every(e=>branch.includes(e)))))continue
			if(!valid(branch)||!sites.some(leaf))continue
			// Position only. The middle of the ordered samples does not
			// participate in the identity or ownership decision.
			const pts=ctx.raw.get(head).points
			const pair=[pts[Math.floor((pts.length-1)/2)],pts[Math.floor(pts.length/2)]]
			const position=pair[0].map((x,i)=>(x+pair[1][i])/2)
			found.push({center,head,position,branch:ids(branch)})
		}
		return found.sort((a,b)=>u(a.center)-u(b.center))
	}
	function inspect(flag,s){
		const staff=s.staff
		const others=r.signals.filter(t=>t!==flag).flatMap(t=>t.items||[])
		if(flag.items.some(a=>others.some(b=>a.kind===b.kind&&a.id===b.id)))return
		const ms=flag.items.filter(t=>t.kind==='masă')
		if(ms.length!==1)return
		const mass=g.masses.find(m=>m.id===ms[0].id)
		if(!mass?.nodes.length||!mass.runs.length)return
		const claimed=flag.items.filter(t=>t.kind==='trăsătură').map(t=>r.unexplained.find(q=>q.kind===t.kind&&q.id===t.id))
		if(claimed.some(t=>!t?.edges?.length))return
		const pool=unique(claimed.flatMap(t=>t.edges.map(i=>byId.get(i))))
		const occupied=new Set(r.unexplained.filter(t=>t.kind==='trăsătură'&&others.some(a=>a.kind===t.kind&&a.id===t.id)).flatMap(t=>t.edges||[]))
		if(pool.some(e=>occupied.has(e.id)))return
		const anchor=edges.get(s.lineId)
		const end=unique(anchor.flatMap(ends)).filter(i=>at(g.nodes[i],s.freePoint))
		if(end.length!==1)return
		const tip=end[0]
		const contacts=anchor.filter(e=>ends(e).includes(tip)&&valid([e]))
		if(contacts.length!==1)return
		const back=other(contacts[0],tip)
		const carriers=unique(pool.flatMap(e=>e.lineIds.filter(free))).map(line=>{
			const es=ink(line).filter(e=>pool.includes(e))
			const path=chain(es)
			if(!path||!valid(es))return
			return {line,path,edges:ids(es)}
		}).filter(Boolean)
		const adjacent=carriers.filter(t=>t.path.includes(back))
		const embedded=carriers.filter(t=>t.path.some(i=>mass.nodes.includes(i)))
		if(adjacent.length!==1||embedded.length!==1||adjacent[0]===embedded[0])return
		const [outer]=adjacent,[inner]=embedded
		if(outer.path.some(i=>inner.path.includes(i)))return
		const parts=[]
		for(const t of claimed){
			const es=t.edges.map(i=>byId.get(i)),vs=chain(es)
			if(!vs||!valid(es)||!vs.every(bare))continue
			const lines=es[0].lineIds.filter(i=>free(i)&&es.every(e=>e.lineIds.includes(i)))
			if(lines.length!==1||[inner.line,outer.line].includes(lines[0]))continue
			if(outer.path.includes(vs[0]))vs.reverse()
			if(!outer.path.includes(vs.at(-1))||!inner.path.includes(vs.at(-2)))continue
			const [line]=lines
			const cross=vs.at(-3)
			if(cross===undefined||!ink(line).some(e=>ends(e).includes(cross)))continue
			parts.push({line,shaft:ids(es),start:vs[0],cross,joint:vs.at(-2),tip:vs.at(-1)})
		}
		if(parts.length<2)return
		const direction=Math.sign(u(back)-u(parts[0].tip))
		parts.sort((a,b)=>direction*(u(a.cross)-u(b.cross)))
		const increasing=xs=>xs.every((x,j)=>!j||x>xs[j-1])
		const ordered=xs=>increasing(xs)||increasing([...xs].reverse())
		if(!ordered(parts.map(p=>inner.path.indexOf(p.joint)))||!ordered([...parts.map(p=>outer.path.indexOf(p.tip)),outer.path.indexOf(back)]))return
		const cross=parts.at(-1).cross
		const links=incident[cross].filter(e=>e.lineIds.includes(s.lineId)&&e.lineIds.some(i=>rows.get(i)?.startsWith(staff+'/')))
		if(links.length!==1)return
		const ac=other(links[0],cross)
		const lanes=unique(links[0].lineIds.map(i=>rows.get(i)).filter(l=>l?.startsWith(staff+'/')))
		if(lanes.length!==1)return
		const [row]=lanes,k=Number(row.split('/')[1])
		const sites=[...parts.map(p=>p.cross),ac]
		const span=[]
		for(const [j,i] of sites.entries()){
			const peer=sites[j+1]
			if(peer===undefined)break
			const rung=incident[i].filter(e=>other(e,i)===peer&&lane(e,row))
			if(rung.length!==1)return
			span.push(rung[0])
		}
		if(!valid(span))return
		const limit=incident[sites[0]].filter(e=>lane(e,row)&&direction*(u(other(e,sites[0]))-u(sites[0]))<0)
		if(limit.length!==1||!valid(limit))return
		const lower=other(limit[0],sites[0])
		const side=Math.sign(v(parts[0].joint)-v(parts[0].cross))
		if(!side||!parts.every(p=>(v(p.joint)-v(p.cross))*side>0))return
		const heads=branches(staff,k,side,Math.min(u(lower),u(ac)),Math.max(u(lower),u(ac)))
		if(heads.length!==parts.length)return
		if(direction<0)heads.reverse()
		const proof=[]
		for(const [i,p] of parts.entries()){
			const last=p.tip,previous=i?sites[i-1]:lower,next=sites[i+1]
			if((u(heads[i].center)-u(previous))*(u(heads[i].center)-u(next))>=0)return
			Object.assign(p,heads[i])
			// A through crossing has separate ink leaving the far rail.
			// A terminal contact alone also permits a merged junction.
			const exits=incident[last].filter(e=>!p.shaft.includes(e.id)&&!outer.edges.includes(e.id)&&leaf(other(e,last))&&valid([e]))
			if(exits.length===1)p.exit=exits[0].id
			else p.open=true
			proof.push(...p.shaft)
		}
		const tie=[ac,back].map(i=>anchor.filter(e=>ends(e).includes(i)&&mass.nodes.includes(other(e,i))))
		if(tie.some(es=>es.length!==1))return
		const runs=mass.runs.map(([y,x,z])=>({a:mass.nodes[0],b:mass.nodes[0],points:[[x,y],[z,y]]}))
		if(!valid([...runs,...tie.flat(),...contacts,...span,...[...inner.edges,...outer.edges,...proof].map(i=>byId.get(i))]))return
		const covered=new Set([...proof,...inner.edges,...outer.edges,...parts.map(p=>p.exit)])
		if(pool.some(e=>!covered.has(e.id)))return
		if(!parts.some(p=>!p.open))return
		return {staff,anchor:s.id,mass:mass.id,inner,outer,parts,row:ids(span),tie:ids([...contacts,...tie.flat()])}
	}
	for(const flag of r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.length===1&&t.items?.length)){
		const s=r.stems.find(s=>s.id===flag.stems[0])
		if(!s||s.heads.length!==1||s.lineIds.length!==1||s.beams.length||r.beamGroups.some(a=>a.includes(s.id)))continue
		const c=inspect(flag,s)
		if(c)options.push(c)
	}
	const lines=c=>[c.inner.line,c.outer.line,...c.parts.flatMap(p=>[p.line,p.head])]
	return options.filter(c=>!options.some(t=>t!==c&&(t.anchor===c.anchor||lines(t).some(i=>lines(c).includes(i)))))
}
module.exports={bundles}
