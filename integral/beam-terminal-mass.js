'use strict'
const {supported}=require('./anchor-cycle')
const {evidence,chain}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function terminalMass(ctx,im){
	const {g,r,edges,rows}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const u=i=>U([g.nodes[i].x,g.nodes[i].y])
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set([...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const options=[]
	for(const b of r.beams){
		if(b.lineIds.length<2||b.stems.length<3||r.signals.some(t=>t.beamId===b.id||t.beams?.includes(b.id)))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.staff!==ss[0].staff||s.heads.length!==1||s.beams.length!==1||s.beams[0]!==b.id))continue
		if(!r.beamGroups.some(a=>a.length===ss.length&&ss.every(s=>a.includes(s.id))))continue
		ss.sort((a,b)=>U(a.freePoint)-U(b.freePoint))
		const staff=ss[0].staff
		const arms=ss.map(s=>{
			const es=unique(s.lineIds.flatMap(i=>edges.get(i)))
			const sites=unique(es.flatMap(ends))
			const tips=sites.filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1])
			return {s,es,sites,tip:tips.length===1?tips[0]:undefined}
		})
		if(arms.some((a,i)=>a.tip===undefined||i&&u(a.tip)<=u(arms[i-1].tip)))continue
		const open=arms.filter(a=>incident[a.tip].length===1&&g.nodes[a.tip].masses.length===1)
		if(open.length!==1)continue
		if(open[0]===arms[0])arms.reverse()
		if(open[0]!==arms.at(-1))continue
		const mass=g.masses[g.nodes[open[0].tip].masses[0]]
		if(r.symbols.some(t=>t.masses?.includes(mass.id))||r.signals.some(t=>t.items?.some(a=>a.kind==='masă'&&a.id===mass.id)))continue
		const internal=unique(mass.nodes.flatMap(i=>incident[i])).filter(e=>ends(e).every(i=>mass.nodes.includes(i)))
		if(internal.some(e=>claimed.has(e.id)))continue
		const dir=Math.sign(u(open[0].tip)-u(arms[0].tip))
		const beyond=i=>dir*(u(i)-u(arms.at(-2).tip))>0&&dir*(u(open[0].tip)-u(i))>0
		const lanes=[]
		for(const line of b.lineIds){
			if(used.has(line)||rows.has(line)||r.beams.some(t=>t!==b&&t.lineIds.includes(line)))continue
			const es=ink(line),vs=chain(es)
			if(!vs||!valid(es)||vs.some(i=>open[0].sites.includes(i)))continue
			if(beyond(vs[0]))vs.reverse()
			if(!beyond(vs.at(-1))||!mass.nodes.includes(vs.at(-1)))continue
			lanes.push({line,vs,es})
		}
		if(lanes.length!==2)continue
		lanes.sort((a,b)=>a.line-b.line)
		if(lanes[0].es.some(e=>lanes[1].es.includes(e)))continue
		const tracks=lanes.flatMap(t=>t.es)
		// Follow each shaft from its tip to the first direct staff
		// connection with the neighbouring shaft. No other staff detour.
		const proofs=[]
		for(const row of r.staves.find(t=>t.id===staff).rows){
			const on=e=>e.lineIds.some(i=>row.lineIds.includes(i))
			const routes=arms.map(({es,tip,s})=>{
				const continuation=e=>ends(e).every(v=>g.nodes[v].through?.some(pair=>pair.includes(e.id)&&
					es.some(t=>t!==e&&pair.includes(t.id)&&(!on(t)||s.lineIds.some(j=>ink(j).includes(t))))))
				const available=es.filter(e=>!tracks.includes(e)&&(!on(e)||continuation(e)))
				const via=new Set([tip])
				for(const v of via)for(const e of available)if(ends(e).includes(v))via.add(e.a+e.b-v)
				return {available,via}
			})
			const rungs=routes.slice(1).map(({via,available},i)=>unique([...via].flatMap(v=>incident[v].filter(e=>
				on(e)&&!available.includes(e)&&!routes[i].available.includes(e)&&!tracks.includes(e)&&routes[i].via.has(e.a+e.b-v)))))
			if(rungs.some(a=>a.length!==1))continue
			const sites=routes.map(({via},i)=>[...via].filter(v=>(!i||ends(rungs[i-1][0]).includes(v))&&
				(i===routes.length-1||ends(rungs[i][0]).includes(v))))
			if(sites.some(a=>a.length!==1)||new Set(sites.flat()).size!==arms.length)continue
			const paths=routes.map(({available},i)=>singlePath(available.map(e=>({ends:ends(e),e})),arms[i].tip,sites[i][0]))
			if(paths.some(p=>!p?.route.length))continue
			const extensions=[],sharedRows=[]
			const contacts=lanes.map(({vs})=>paths.slice(0,-1).map((p,i)=>{
				const direct=p.vertices.filter(v=>vs.includes(v))
				if(direct.length)return direct
				const links=incident[arms[i].tip].filter(e=>!tracks.includes(e)&&vs.includes(e.a+e.b-arms[i].tip)&&
					(e.lineIds.some(j=>arms[i].s.lineIds.includes(j))||
					lanes.every(a=>e.lineIds.includes(a.line))&&e.lineIds.some(j=>rows.has(j)&&ink(j).includes(e))))
				if(links.length!==1)return []
				if(!links[0].lineIds.some(j=>arms[i].s.lineIds.includes(j)))sharedRows.push({stem:arms[i].s.id,edge:links[0].id,line:lanes.find(l=>l.vs===vs).line})
				extensions.push(links[0])
				return [links[0].a+links[0].b-arms[i].tip]
			}))
			if(contacts.some(a=>a.some(t=>t.length!==1)))continue
			if(contacts.some((a,j)=>a[0][0]!==lanes[j].vs[0]||a.some(([v],i)=>i&&lanes[j].vs.indexOf(v)<=lanes[j].vs.indexOf(a[i-1][0]))))continue
			const shafts=[...extensions,...paths.flatMap(p=>p.route.map(t=>t.e))]
			if(!valid([...shafts,...tracks,...rungs.flat()])||[...shafts,...tracks].some(e=>claimed.has(e.id)))continue
			const joint=mass.runs.map(([y,x,z])=>({a:open[0].tip,b:open[0].tip,points:[[x,y],[z,y]]}))
			if(!supported([...tracks,...shafts,...internal,...joint],g.nodes,im))continue
			if(!supported([...internal,...joint,...lanes.map(l=>l.es.find(e=>ends(e).includes(l.vs.at(-1))))],g.nodes,im))continue
			proofs.push({sharedRows,bridges:ids(shafts),rowProof:ids(rungs.flat())})
		}
		if(proofs.length!==1)continue
		const stems=arms.map(t=>t.s.id)
		options.push({staff,beam:b.id,stems,members:[stems,stems],lines:lanes.map(t=>[t.line]),tracks:lanes.map(t=>ids(t.es)),
			...proofs[0],internal:ids(internal),terminal:open[0].s.id,mass:mass.id,tips:lanes.map(t=>t.vs.at(-1)),shared:b.lineIds.filter(i=>!lanes.some(t=>t.line===i)).sort((a,b)=>a-b)})
	}
	const owned=c=>[...c.tracks.flat(),...c.bridges]
	return options.filter(c=>!options.some(t=>t!==c&&owned(t).some(i=>owned(c).includes(i))))
}
module.exports={terminalMass}
