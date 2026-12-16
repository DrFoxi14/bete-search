'use strict'
const {primitives}=require('./pen-motifs')
const {chain}=require('./beam-lanes')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const ends=e=>[e.a,e.b]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),rows=new Map(),out=[]
	for(const t of r.staves)for(const [i,row] of t.rows.entries())for(const k of row.lineIds)rows.set(k,t.id+'/'+i)
	const U=v=>g.nodes[v].x*r.frame.d[0]+g.nodes[v].y*r.frame.d[1]
	const reserved=new Set([...r.beams,...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const free=e=>!taken.has(e.id)&&!edges.get(e.id).some(k=>reserved.has(k)||rows.has(k))
	const open=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.assignedStem==null&&!used.has(u.id)&&
		!['heads','beams','barlines','stems'].some(k=>u.touches[k].length))
	const shafts=open.filter(u=>u.staves.length===1&&u.edges.every(i=>free(g.edges[i]))&&chain(u.edges.map(i=>g.edges[i])))
	const occupied=new Set(r.heads.flatMap(h=>h.faces||[])),pairs=new Map()
	for(const f of g.faces){
		if(occupied.has(f.id)||!f.runs.length||f.boundary.edges.some(i=>!free(g.edges[i])))continue
		for(const id of f.boundary.edges){
			if(!pairs.has(id))pairs.set(id,[])
			pairs.get(id).push(f)
		}
	}
	for(const [id,faces] of pairs){
		if(faces.length!==2)continue
		const base=g.edges[id],ms=distinct(faces.flatMap(f=>f.boundary.masses))
		if(ms.length>1||faces.some(f=>f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean))))continue
		const m=g.masses[ms[0]]
		if(m&&(r.symbols.some(t=>t.masses?.includes(m.id))||r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id))))continue
		const port=v=>m?.nodes.includes(v)?m.nodes[0]:v
		const [a,b]=ends(base).map(port)
		if(a===b)continue
		const around=v=>distinct((m&&v===m.nodes[0]?m.nodes:[v]).flatMap(i=>at.get(i)||[]))
		const nodes=g.nodes.slice()
		if(m)for(const v of m.nodes)nodes[v]={...nodes[v],pixels:[...nodes[v].pixels,...pixels(m)]}
		const es=distinct(faces.flatMap(f=>f.boundary.edges)).map(i=>g.edges[i])
		const arms=[]
		for(const start of around(a).filter(e=>es.includes(e)&&e!==base)){
			let e=start,v=a
			const seen=new Set(),path=[]
			while(e&&v!==b&&!seen.has(v)){
				seen.add(v)
				path.push(e)
				v=port(e.a)===v?port(e.b):port(e.a)
				e=only(around(v).filter(t=>t!==e&&es.includes(t)))
			}
			if(v===b)arms.push(path)
		}
		if(arms.length!==2||arms[0].some(e=>arms[1].includes(e)))continue
		const core=[base,...arms.flat()]
		const paper=arms.map(path=>separates([base,...path],{nodes},im))
		if(paper.some(t=>!t)||paper[0].join()===paper[1].join())continue
		const rim=distinct(core.flatMap(ends).map(port))
		const extra=[a,b].map(v=>only(around(v).filter(e=>!core.includes(e)&&edges.get(e.id).some(k=>edges.get(id).includes(k)))))
		if(extra.some(t=>!t)||!extra.every(free))continue
		for(const u of shafts){
			const shaft=u.edges.map(i=>g.edges[i]),path=chain(shaft)
			const line=only(edges.get(shaft[0].id).filter(k=>shaft.every(e=>edges.get(e.id).includes(k))))
			if(line===undefined||shaft.some(e=>core.includes(e)))continue
			for(const seq of [path,[...path].reverse()]){
				const tip=seq[0],root=seq.at(-1),staff=u.staves[0]
				const link=rim.includes(port(root))?[]:at.get(root).filter(e=>!shaft.includes(e)&&
					edges.get(e.id).includes(line)&&rim.includes(port(e.a+e.b-root)))
				if(!rim.includes(port(root))&&link.length!==1)continue
				const joint=link.length?link[0].a+link[0].b-root:root
				const cross=link.length?root:seq.at(-2)
				const side=at.get(cross).filter(e=>!shaft.includes(e)&&!link.includes(e))
				if(side.length!==2||!side.every(free))continue
				const sides=side.map(e=>U(e.a+e.b-cross)-U(cross))
				if(sides[0]*sides[1]>=0)continue
				const carriers=[[base,...extra],side].map(es=>open.filter(q=>!q.class&&q.edges.length&&q.edges.every(i=>es.some(e=>e.id===i))))
				if(!carriers[0].some(q=>q.edges.includes(id))||!side.every(e=>carriers[1].some(q=>q.edges.includes(e.id))))continue
				const levels=[],proof=[...shaft,...link,...core,...extra,...side]
				for(const v of seq){
					const lanes=at.get(v).filter(e=>!shaft.includes(e)&&edges.get(e.id).some(k=>rows.has(k)))
					if(!lanes.length)continue
					const label=only(distinct(lanes.flatMap(e=>edges.get(e.id).map(k=>rows.get(k))).filter(Boolean)))
					if(!label?.startsWith(staff+'/')||lanes.length!==2||!nodes[v].through.some(pair=>lanes.every(e=>pair.includes(e.id)))){levels.length=0;break}
					levels.push(Number(label.split('/')[1]))
					proof.push(...lanes)
				}
				const last=r.staves.find(t=>t.id===staff).rows.length-1
				if(levels.length<2||![0,last].includes(levels.at(-1))||levels.some((x,i)=>i&&x-levels[i-1]!==(!levels.at(-1)?-1:1)))continue
				if(!supported(proof,nodes,im))continue
				out.push({staff,stroke:u.id,root:joint,tip,line,faces:faces.map(f=>f.id),paper,divider:id,ledgers:carriers.map(a=>a.map(t=>t.id)),
					edges:distinct(proof.map(e=>e.id))})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(q.stroke===p.stroke||p.faces.some(i=>q.faces.includes(i)))))
}
function apply({res,relations:r},p){
	const g=res.graph,fs=p.faces.map(i=>g.faces[i]),runs=fs.flatMap(f=>f.runs)
	const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
	const size=[extent(runs.flatMap(([,a,b])=>[a,b])),extent(runs.map(([y])=>y))]
	const x=(fs[0].x+fs[1].x)/2,y=(fs[0].y+fs[1].y)/2
	const a=g.nodes[p.root],b=g.nodes[p.tip],staff=p.staff
	const head=1+Math.max(-1,...r.heads.map(t=>t.id)),stem=1+Math.max(-1,...r.stems.map(t=>t.id))
	const stroke=id=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===id)
	const prior=structuredClone([p.stroke,...p.ledgers.flat()].map(stroke))
	stroke(p.stroke).assignedStem=stem
	r.heads.push({id:head,x,y,size,faces:p.faces,staff,stems:[stem],hollow:true,hypothesis:true,alternatives:[],duration:null})
	r.stems.push({id:stem,staff,lineId:p.line,lineIds:[p.line],heads:[head],beams:[],beamCount:0,
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:[a.x,a.y],freePoint:[b.x,b.y],alternatives:[],hypothesis:true})
	r.links.headStem.push({stemId:stem,headId:head,hypothesis:true,contact:'joint'})
	for(const ids of p.ledgers){
		const [u,...parts]=ids.map(stroke)
		for(const t of parts)t.assignedLedger=u.id
		const es=distinct(ids.flatMap(i=>stroke(i).edges))
		Object.assign(u,{edges:es,lineIds:distinct(ids.flatMap(i=>stroke(i).lineIds)),class:'linie-suplimentară',
			staves:[staff],ledgerHeads:[head],hypothesis:true})
		if(parts.length){
			const boxes=[u,...parts].map(t=>t.box)
			u.box=u.box.map((_,k)=>(k<2?Math.min:Math.max)(...boxes.map(q=>q[k])))
		}
	}
	r.signals.push({kind:'contur-pe-linie',source:'pen-ledger-ring',proof:p,heads:[head],stems:[stem],prior,hypothesis:true})
}
module.exports={candidates,apply}
