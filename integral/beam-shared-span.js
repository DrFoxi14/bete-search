'use strict'
const {evidence,chain}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function spans(ctx,im){
	const {g,r,rows,edges}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const U=s=>s.freePoint[0]*r.frame.d[0]+s.freePoint[1]*r.frame.d[1]
	const options=[]
	for(const b of r.beams){
		if(b.lineIds.length<2||r.signals.some(t=>t.beamId===b.id||t.beams?.includes(b.id)))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.staff!==ss[0].staff||s.heads.length!==1||s.beams.length!==1||s.beams[0]!==b.id))continue
		if(!r.beamGroups.some(a=>a.length===ss.length&&ss.every(s=>a.includes(s.id))))continue
		ss.sort((a,b)=>U(a)-U(b))
		if(ss.some((s,j)=>j&&U(s)===U(ss[j-1])))continue
		const extra=ss.filter(s=>s.beamCount===3)
		if(extra.length!==2||ss.indexOf(extra[1])!==ss.indexOf(extra[0])+1||ss.some(s=>!extra.includes(s)&&s.beamCount!==2))continue
		if(!extra.every(s=>r.signals.some(t=>t.kind==='grindă-din-punte'&&t.stems.includes(s.id)&&t.count===3&&t.skeleton===2)))continue
		const arms=ss.map(s=>{
			const shaft=unique(s.lineIds.flatMap(i=>edges.get(i)))
			const tips=unique(shaft.flatMap(ends)).filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1])
			return {s,shaft,tip:tips.length===1?tips[0]:undefined}
		})
		if(arms.some(t=>t.tip===undefined))continue
		const open=arms.filter(t=>incident[t.tip].length===1&&g.nodes[t.tip].masses.length===1)
		if(open.length!==1)continue
		if(open[0]===arms.at(-1))arms.reverse()
		if(open[0]!==arms[0])continue
		const mass=g.masses[g.nodes[arms[0].tip].masses[0]]
		if(!mass.nodes.includes(arms[0].tip)||r.symbols.some(t=>t.masses?.includes(mass.id)))continue
		// Join fragments only by a shared sampled edge.
		const bundles=[]
		for(const i of b.lineIds.slice().sort((a,b)=>a-b)){
			const hits=bundles.filter(t=>ink(i).some(e=>t.es.includes(e)))
			for(const t of hits)bundles.splice(bundles.indexOf(t),1)
			bundles.push({lines:[i,...hits.flatMap(t=>t.lines)].sort((a,b)=>a-b),es:unique([...ink(i),...hits.flatMap(t=>t.es)])})
		}
		if(bundles.length!==2||b.lineIds.some(i=>!ink(i).length||rows.has(i)))continue
		for(const t of bundles){
			t.vs=chain(t.es)
			if(t.vs&&mass.nodes.includes(t.vs.at(-1)))t.vs.reverse()
		}
		if(bundles.some(t=>!t.vs||!mass.nodes.includes(t.vs[0])||incident[t.vs[0]].length!==1||!valid(t.es)))continue
		const [a,d]=bundles,tracks=[...a.es,...d.es],tips=bundles.map(t=>t.vs[0])
		const common=a.vs.filter(v=>d.vs.includes(v))
		if(!common.length||common.some(v=>!bundles.every(t=>g.nodes[v].through.some(pair=>pair.every(i=>t.es.some(e=>e.id===i))))))continue
		const points=[]
		for(const [y,l,h] of mass.runs)for(let x=l;x<=h;x++)points.push([x,y])
		if(!points.length||!continuous(tips.map(b=>({a:arms[0].tip,b,points})),g.nodes,im))continue
		const bridges=[],sites=[]
		// A shaft may touch both tracks at the very same junction.
		for(const {shaft,tip} of arms.slice(1)){
			const avail=shaft.filter(e=>!tracks.includes(e))
			const reached=new Set([tip])
			for(const v of reached){
				if(common.includes(v))continue
				for(const e of avail)if(ends(e).includes(v))reached.add(e.a+e.b-v)
			}
			const hits=bundles.map(t=>t.vs.filter(v=>reached.has(v)))
			if(hits.some(v=>v.length!==1))break
			const pair=hits.flat()
			const arcs=avail.map(e=>({ends:ends(e),e}))
			const path=pair.map(v=>v===tip?{vertices:[v],route:[]}:singlePath(arcs,tip,v))
				.find(p=>p&&pair.every(i=>p.vertices.includes(i)))
			if(!path)break
			bridges.push(...path.route.map(t=>t.e))
			sites.push(pair)
		}
		if(sites.length!==arms.length-1||bundles.some(({vs},j)=>sites.at(-1)[j]!==vs.at(-1)||sites.some((p,i)=>vs.indexOf(p[j])<=(i?vs.indexOf(sites[i-1][j]):0))))continue
		if(common.some(v=>!sites.some(p=>p.every(i=>i===v))))continue
		// An independent staff primitive spans only the two adjacent shafts
		// with conflicting counts. Keep both paths around its enclosed face.
		const pair=arms.filter(t=>extra.includes(t.s))
		for(const [i,row] of rows){
			if(!row.startsWith(ss[0].staff+'/')||used.has(i))continue
			const es=ink(i)
			if(!es.length||es.some(e=>tracks.includes(e)||bridges.includes(e)))continue
			const groups=new Map()
			for(const e of es){
				const key=ends(e).sort().join('/')
				groups.set(key,[...(groups.get(key)||[]),e])
			}
			const parts=[...groups.values()],vs=chain(parts.map(p=>p[0]))
			if(!vs||!parts.some(p=>p.length>1&&ends(p[0]).every(v=>v!==vs[0]&&v!==vs.at(-1))))continue
			const contacts=arms.map(t=>vs.filter(v=>t.s.lineIds.flatMap(ink).some(e=>!es.includes(e)&&!tracks.includes(e)&&ends(e).includes(v))))
			if(contacts.some((a,j)=>a.length!==Number(pair.includes(arms[j]))))continue
			if(![vs[0],vs.at(-1)].every(v=>contacts.flat().includes(v)))continue
			const links=pair.flatMap(t=>{
				const v=contacts[arms.indexOf(t)][0]
				const gates=sites[arms.indexOf(t)-1]||[]
				if(gates.includes(v))return []
				const link=t.s.lineIds.flatMap(ink).filter(e=>!es.includes(e)&&ends(e).includes(v)&&ends(e).some(w=>gates.includes(w)))
				return link.length===1?link:[null]
			})
			if(links.includes(null))continue
			const all=[...tracks,...bridges,...links,...es]
			if(all.some(e=>claimed.has(e.id))||!valid(all)||!valid(es))continue
			const stems=arms.map(t=>t.s.id),members=pair.map(t=>t.s.id)
			options.push({staff:ss[0].staff,beam:b.id,stems,members:[stems,stems,members],
				lines:[a.lines,d.lines,[i]],tracks:[ids(a.es),ids(d.es),ids(es)],bridges:ids(unique([...bridges,...links])),
				terminal:stems[0],mass:mass.id,tips,common,sites,rowProof:[],shared:[],sharedRows:members.map(stem=>({stem,line:i}))})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.beam===c.beam||t.tracks.flat().some(i=>c.tracks.flat().includes(i)))))
}
module.exports={spans}
