'use strict'
const {singlePath}=require('./chord-path')
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,i)=>e.a+e.b-i
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function junctions(ctx,im){
	const {g,r,rows,isolated,free,raw}=ctx
	const {byId,ink,incident,valid,strokes}=evidence(ctx,im)
	const unclaimed=new Set(strokes.flatMap(t=>t.edges))
	const reserved=new Set(r.unexplained.filter(t=>t.kind==='trăsătură'&&!strokes.includes(t)).flatMap(t=>t.edges||[]))
	const open=e=>unclaimed.has(e.id)&&!reserved.has(e.id)
	const exact=(i,p)=>g.nodes[i].x===p[0]&&g.nodes[i].y===p[1]
	const leaf=i=>!g.nodes[i].masses.length&&incident[i].length===1
	const lines=es=>es[0].lineIds.filter(l=>free(l)&&es.every(e=>ink(l).includes(e)))
	const at=i=>incident[i].flatMap(e=>e.lineIds.map(l=>rows.get(l)).filter(Boolean))
	const head=id=>r.heads.find(h=>h.id===id)
	const options=[]
	// A candidate head on the outer shaft is also a junction. Require
	// independent ink through the junction and two disjoint returns.
	for(const s of isolated){
		if(s.heads.length!==2||s.lineIds.length!==1)continue
		const {staff}=s
		const flags=r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.length===1&&t.stems[0]===s.id&&t.heads?.length===1)
		if(flags.length!==1)continue
		const [flag]=flags,retire=flag.heads[0]
		if(!s.heads.includes(retire)||s.heads.some(i=>head(i)?.stems.length!==1))continue
		const keep=s.heads.find(i=>i!==retire)
		if(r.links.accidentalHead?.some(t=>t.head===retire)||r.signals.some(t=>t!==flag&&t.heads?.includes(retire)&&t.kind!=='umplere-ambiguă'))continue
		const hit=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)
		const caps=g.masses.filter(m=>flag.items?.some(t=>t.kind==='masă'&&m.id===t.id)&&hit(m,head(keep)))
		const joints=g.masses.filter(m=>hit(m,head(retire)))
		if(caps.length!==1||joints.length!==1||caps[0]===joints[0])continue
		const [m]=joints,[cap]=caps
		const shaft=ink(s.lineId)
		const ties=shaft.filter(e=>ends(e).some(i=>m.nodes.includes(i)))
		const foot=ties.filter(e=>ends(e).some(i=>exact(i,s.headPoint)))
		if(ties.length!==2||foot.length!==1)continue
		const end=ends(foot[0]).find(i=>exact(i,s.headPoint))
		const stemTop=shaft.flatMap(ends).find(i=>exact(i,s.freePoint))
		if(stemTop===undefined)continue
		const crown=incident[stemTop].filter(e=>cap.nodes.includes(other(e,stemTop)))
		if(!crown.length)continue
		const runs=[m,cap].flatMap(a=>a.runs.map(([y,x,z])=>({a:a.nodes[0],b:a.nodes[0],points:[[x,y],[z,y]]})))
		const fixed=[...shaft,...crown]
		if(!valid([...runs,...fixed]))continue
		const rails=unique(m.nodes.flatMap(i=>incident[i].filter(open)))
		if(rails.length!==1)continue
		const [bridge]=rails,mid=ends(bridge).find(i=>!m.nodes.includes(i))
		if(mid===undefined||lines([bridge]).length!==1)continue
		const [short]=lines([bridge])
		const shafts=strokes.filter(t=>!t.edges.includes(bridge.id)&&t.edges.some(i=>ends(byId.get(i)).includes(mid)))
		if(shafts.length!==1)continue
		const body=shafts[0].edges.map(i=>byId.get(i)),path=chain(body)
		if(!path||!body.every(open)||lines(body).length!==1||!path.slice(1,-1).includes(mid))continue
		const [line]=lines(body)
		for(const tip of [path[0],path.at(-1)]){
			const seq=path[0]===tip?[...path].reverse():path
			const start=seq[0],before=seq[seq.indexOf(mid)-1],after=seq[seq.indexOf(mid)+1]
			const near=unique(at(before).filter(k=>k.startsWith(staff+'/')&&shaft.some(e=>ends(e).some(i=>at(i).includes(k)))))
			const far=unique(at(after).filter(k=>at(end).includes(k)&&k.startsWith(staff+'/')))
			if(near.length!==1||far.length!==1||near[0]===far[0])continue
			const [row]=far
			const lane=e=>e.lineIds.some(i=>rows.get(i)===row)
			const long=strokes.filter(t=>t!==shafts[0]&&t.edges.some(i=>ends(byId.get(i)).includes(tip)))
			if(long.length!==1)continue
			const rail=long[0].edges.map(i=>byId.get(i)),route=chain(rail)
			if(!route||!rail.every(open)||lines(rail).length!==1||!route.slice(1,-1).includes(tip))continue
			const [main]=lines(rail)
			const connect=incident[end].filter(e=>lane(e)&&e.lineIds.includes(main)&&[route[0],route.at(-1)].includes(other(e,end)))
			if(connect.length!==1)continue
			if(other(connect[0],end)!==route[0])route.reverse()
			if(!leaf(route.at(-1)))continue
			// Across the staff row the inner stem lies strictly between
			// the two external stems. The last beam end is detached.
			const peerSites=incident[after].filter(lane).map(e=>other(e,after)).filter(i=>!route.includes(i))
			if(peerSites.length!==1)continue
			const peers=isolated.filter(t=>t!==s&&t.staff===staff&&t.heads.length===1&&t.lineIds.length===1&&
				ink(t.lineId).some(e=>ends(e).some(i=>peerSites.includes(i))&&ends(e).some(i=>leaf(i)&&exact(i,t.freePoint))))
			if(peers.length!==1)continue
			const [peer]=peers
			if(r.signals.some(t=>t.stems?.includes(peer.id)&&t.kind==='steag-ambiguu'))continue
			const peerInk=ink(peer.lineId)
			const onNear=es=>unique(es.flatMap(ends).filter(i=>incident[i].filter(e=>e.lineIds.some(l=>rows.get(l)===near[0])).length>1))
			const aSites=onNear(shaft),bSites=onNear(peerInk)
			const bCross=bSites.filter(i=>peerInk.some(e=>ends(e).includes(i)&&ends(e).includes(peerSites[0])))
			if(aSites.length!==1||bCross.length!==1)continue
			const rowEdges=g.edges.filter(e=>e.lineIds.some(l=>rows.get(l)===near[0]))
			const span=singlePath(rowEdges.map(e=>({ends:ends(e),e})),aSites[0],bCross[0])
			if(!span?.vertices.includes(before))continue
			const peerMass=g.masses.filter(t=>hit(t,head(peer.heads[0])))
			if(peerMass.length!==1)continue
			const [left]=peerMass
			const u=i=>g.nodes[i].x*r.frame.d[0]+g.nodes[i].y*r.frame.d[1]
			const between=(a,b,c)=>(u(b)-u(a))*(u(b)-u(c))<0
			if(!between(end,tip,route.at(-1))||!between(tip,route.at(-1),peerSites[0]))continue
			const boundary=incident[after].filter(lane)
			if(boundary.length!==2||!boundary.some(e=>route.includes(other(e,after))))continue
			const direction=Math.sign(Number(near[0].split('/')[1])-Number(row.split('/')[1]))
			const level=staff+'/'+(Number(near[0].split('/')[1])+direction)
			const branches=[]
			for(const a of left.nodes)for(const e of incident[a]){
				const site=other(e,a)
				if(!e.lineIds.some(i=>rows.get(i)===level)||!between(a,site,stemTop))continue
				for(const t of strokes.filter(t=>t.edges.some(i=>ends(byId.get(i)).includes(site)))){
					const branch=t.edges.map(i=>byId.get(i)),vs=chain(branch)
					if(!vs||!branch.every(open)||!vs.slice(1,-1).includes(site))continue
					const outside=staff+'/'+(Number(level.split('/')[1])+direction)
					if(![vs[0],vs.at(-1)].some(leaf)||![vs[0],vs.at(-1)].some(i=>at(i).includes(outside)))continue
					const own=e.lineIds.filter(i=>free(i)&&branch.some(b=>ink(i).includes(b))&&branch.every(b=>b.lineIds.includes(i)))
					if(own.length===1&&!r.heads.some(h=>h.lineId===own[0]))branches.push({e,branch,head:own[0],site})
				}
			}
			if(branches.length!==1)continue
			const [{e,branch,head:id,site}]=branches
			if(new Set([id,line,short,main]).size!==4)continue
			const proof=[...peerInk,...span.route.map(a=>a.e),...fixed,bridge,...body,...rail,...connect,...boundary]
			if(!valid(peerInk)||!valid([...proof,...runs])||!valid([e,...branch]))continue
			const pts=raw.get(id).points
			const position=pts[Math.floor((pts.length-1)/2)].map((x,i)=>(x+pts[Math.floor(pts.length/2)][i])/2)
			options.push({staff,anchor:s.id,keep,retire,peer:peer.id,line,start,tip,head:id,site,position,short,main,
				mass:m.id,cap:cap.id,left:left.id,edges:ids(unique([...proof,e,...branch])),rail:ids(rail),bridge:bridge.id})
		}
	}
	const owners=c=>[c.anchor,c.peer]
	return options.filter(c=>!options.some(t=>t!==c&&(owners(c).some(i=>owners(t).includes(i))||c.edges.some(i=>t.edges.includes(i)))))
}
module.exports={junctions}
