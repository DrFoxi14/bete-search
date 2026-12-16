'use strict'
const {evidence,chain}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const sites=es=>unique(es.flatMap(ends))
function continuations(ctx,im){
	const {g,r,edges,rows}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const at=(i,p)=>g.nodes[i].x===p[0]&&g.nodes[i].y===p[1]
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set([...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const options=[]
	for(const b of r.beams){
		if(b.lineIds.length<2||b.stems.length<2||r.signals.some(t=>t.beamId===b.id||t.beams?.includes(b.id)))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.staff!==ss[0].staff||s.heads.length!==1||s.beams.length!==1||s.beams[0]!==b.id))continue
		if(!r.beamGroups.some(a=>a.length===ss.length&&ss.every(s=>a.includes(s.id))))continue
		ss.sort((a,b)=>U(a.freePoint)-U(b.freePoint))
		if(ss.some((s,i)=>i&&U(ss[i-1].freePoint)===U(s.freePoint)))continue
		const lines=b.lineIds.filter(i=>!used.has(i)&&!rows.has(i)&&!r.beams.some(t=>t!==b&&t.lineIds.includes(i)))
		const shaft=new Set(ss.flatMap(s=>s.lineIds.flatMap(ink)))
		for(const main of lines){
			const primary=ink(main),vs=chain(primary)
			if(!vs||!valid(primary)||primary.some(e=>shaft.has(e)))continue
			if(at(vs.at(-1),ss[0].freePoint))vs.reverse()
			const gates=ss.map(s=>vs.findIndex(i=>at(i,s.freePoint)))
			if(gates[0]!==0||gates.at(-1)!==vs.length-1||gates.some((k,i)=>i&&k<=gates[i-1]))continue
			const rest=lines.filter(i=>i!==main&&!ink(i).some(e=>primary.includes(e)))
			const secondary=unique(rest.flatMap(ink)).filter(e=>!shaft.has(e)&&valid([e]))
			if(!secondary.length||!valid(secondary))continue
			// Several graph edges can carry the same interval. Keep every
			// supported edge, but visit that pair of junctions only once.
			const bundles=new Map()
			for(const e of secondary)bundles.set(ends(e).sort((a,b)=>a-b).join('/'),e)
			const walk=chain([...bundles.values()])
			if(!walk)continue
			const tips=gates.map(k=>vs[k])
			const rowProof=[]
			let ambiguous=false
			const paths=ss.map((s,i)=>{
				const v=tips[i]
				if(walk.includes(v))return {site:v,es:[]}
				const es=unique(s.lineIds.flatMap(k=>edges.get(k))).filter(e=>!primary.includes(e)&&!secondary.includes(e))
				const usable=es.filter(e=>{
					if(s.lineIds.some(j=>ink(j).includes(e)))return true
					const labels=e.lineIds.map(i=>rows.get(i)).filter(k=>k?.startsWith(s.staff+'/'))
					if(!labels.length||!ends(e).some(i=>walk.includes(i)))return true
					const sides=ends(e).map(i=>incident[i].filter(t=>t!==e&&t.lineIds.some(j=>labels.includes(rows.get(j)))&&
						g.nodes[i].through?.some(pair=>pair.includes(t.id)&&pair.includes(e.id))))
					if(sides.some(a=>a.length!==1)||!valid([e,...sides.flat()]))return true
					rowProof.push(...ids([e,...sides.flat()]))
					return false
				})
				const reached=new Set([v])
				for(const j of reached)for(const e of usable)if(ends(e).includes(j))reached.add(e.a+e.b-j)
				const hits=walk.filter(w=>reached.has(w)).flatMap(w=>{
					if(!s.lineIds.some(j=>ink(j).some(e=>ends(e).includes(w))))return []
					const path=singlePath(usable.map(e=>({ends:ends(e),e})),v,w)
					if(!path||path.route.some(t=>t.e.lineIds.some(i=>rows.has(i))&&!s.lineIds.some(i=>ink(i).includes(t.e)))||path.vertices.slice(1,-1).some(i=>walk.includes(i)))return []
					return [{site:w,es:path.route.map(t=>t.e)}]
				})
				if(hits.length!==1&&walk.some(w=>reached.has(w)))ambiguous=true
				return hits.length===1?hits[0]:undefined
			})
			const contacts=paths.filter(Boolean)
			const joins=contacts.flatMap(t=>t.es)
			if(ambiguous||!contacts.length||!valid([...primary,...secondary,...joins]))continue
			if([...primary,...secondary,...joins].some(e=>claimed.has(e.id)))continue
			const partial=contacts.length===1
			if(partial){
				const [joint]=contacts
				if(!rowProof.length||joint.es.length||ss.length!==2||!endsOf(walk).includes(joint.site))continue
				const leaf=endsOf(walk).find(v=>v!==joint.site)
				const x=U([g.nodes[leaf].x,g.nodes[leaf].y])
				if(incident[leaf].length!==1||g.nodes[leaf].masses.length||!(U(ss[0].freePoint)<x&&x<U(ss[1].freePoint)))continue
				if(paths.some((t,i)=>!t&&ss[i].lineIds.some(j=>sites(ink(j)).some(v=>walk.includes(v)))))continue
			}else{
				if(contacts.length!==ss.length)continue
				if(walk.at(-1)===contacts[0].site)walk.reverse()
				if(walk[0]!==contacts[0].site||walk.at(-1)!==contacts.at(-1).site)continue
				if(contacts.some((t,i)=>i&&walk.indexOf(t.site)<=walk.indexOf(contacts[i-1].site)))continue
			}
			const carriers=rest.filter(i=>ink(i).some(e=>secondary.includes(e))&&valid(ink(i)))
			if(!carriers.length||secondary.some(e=>!carriers.some(i=>ink(i).includes(e))))continue
			const stems=ss.map(s=>s.id)
			options.push({staff:ss[0].staff,beam:b.id,stems,members:[stems,stems.filter((_,i)=>paths[i])],
				lines:[[main],carriers.sort((a,b)=>a-b)],tracks:[ids(primary),ids(secondary)],bridges:ids(joins),rowProof:unique(rowProof).sort((a,b)=>a-b),
				shared:b.lineIds.filter(i=>i!==main&&!carriers.includes(i)).sort((a,b)=>a-b),partial})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.beam===c.beam||t.tracks.flat().some(i=>c.tracks.flat().includes(i)))))
}
const endsOf=a=>[a[0],a.at(-1)]
module.exports={continuations}
