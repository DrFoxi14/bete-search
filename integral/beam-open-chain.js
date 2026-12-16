'use strict'
const {evidence,chain}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function openChains(ctx,im){
	const {g,r,free,isolated,raw}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const U=v=>g.nodes[v].x*r.frame.d[0]+g.nodes[v].y*r.frame.d[1]
	const options=[]
	const tips=new Map()
	for(const s of isolated){
		if(!s.freePoint||!s.heads.length)continue
		for(const v of unique(s.lineIds.flatMap(i=>ctx.edges.get(i)).flatMap(ends)))if(at(v,s.freePoint))tips.set(v,[...(tips.get(v)||[]),s])
	}
	for(const line of raw.keys()){
		if(!free(line))continue
		const track=ink(line),vs=chain(track)
		if(!vs||vs.filter(v=>tips.has(v)).length<2||!valid(track)||track.some(e=>claimed.has(e.id)))continue
		if(U(vs[0])>U(vs.at(-1)))vs.reverse()
		const anchors=vs.flatMap(v=>tips.get(v)||[])
		if(anchors.some(s=>s.staff!==anchors[0].staff)||vs.some(v=>tips.get(v)?.length>1))continue
		const signals=r.signals.filter(t=>t.kind==='punte-deschisă'&&t.near?.length===1&&t.stems.length===anchors.length&&anchors.every(s=>t.stems.includes(s.id)))
		if(signals.length!==1)continue
		const [signal]=signals
		const other=isolated.find(s=>s.id===signal.near[0])
		if(!other||other.staff!==anchors[0].staff||anchors.includes(other))continue
		const arms=s=>unique(s.lineIds.flatMap(ink)).filter(e=>!track.includes(e))
		const extra=arms(other),sites=unique(extra.flatMap(ends)),contacts=[]
		for(const v of sites){
			if(vs.includes(v)&&at(v,other.headPoint)&&other.heads.length)contacts.push({site:v,tip:v,contact:'disputed'})
			if(other.heads.length||other.freePoint||other.headPoint||incident[v].length!==1)continue
			for(const j of g.nodes[v].masses){
				const m=g.masses[j]
				if(!m.nodes.includes(v)||r.symbols.some(s=>s.masses?.includes(j)))continue
				for(const site of [vs[0],vs.at(-1)]){
					if(!m.nodes.includes(site)||!g.nodes[site].masses.includes(j)||incident[site].length!==1)continue
					const points=[]
					for(const [y,l,h] of m.runs)for(let x=l;x<=h;x++)points.push([x,y])
					if(points.length&&continuous([{a:v,b:site,points}],g.nodes,im))contacts.push({site,tip:v,contact:'mass',mass:j})
				}
			}
		}
		if(contacts.length!==1)continue
		const [joint]=contacts
		const gates=vs.filter(v=>tips.has(v)||joint.site===v)
		if(gates.length!==anchors.length+1||gates[0]!==vs[0]||gates.at(-1)!==vs.at(-1))continue
		if(gates.some((v,i)=>i&&U(v)<=U(gates[i-1])))continue
		if(gates.slice(1,-1).some(v=>!g.nodes[v].through.some(pair=>pair.every(i=>track.some(e=>e.id===i)))))continue
		const ss=gates.map(v=>v===joint.site?other:tips.get(v)[0])
		const legs=ss.map((s,i)=>{
			const v=s===other?joint.tip:gates[i],sampled=arms(s)
			const direct=sampled.filter(e=>ends(e).includes(v)).map(e=>[e])
			const extensions=incident[v].filter(e=>!sampled.includes(e)&&!track.includes(e)&&e.lineIds.some(j=>s.lineIds.includes(j)))
			for(const e of extensions){
				const w=e.a+e.b-v
				for(const t of sampled)if(g.nodes[w].through.some(pair=>pair.includes(e.id)&&pair.includes(t.id)))direct.push([e,t])
			}
			return direct
		})
		if(legs.some(a=>a.length!==1||!valid(a[0]))||legs.flat(2).some(e=>claimed.has(e.id)))continue
		if(r.stems.some(s=>!ss.includes(s)&&arms(s).some(e=>ends(e).some(v=>vs.includes(v)))))continue
		options.push({line,stems:ss.map(s=>s.id),staff:other.staff,gates,other:other.id,joint,tracks:[ids(track)],bridges:ids(legs.flat(2)),lines:[[line]],rowProof:[]})
	}
	return options.filter(c=>!options.some(t=>t!==c&&t.stems.some(i=>c.stems.includes(i))))
}
module.exports={openChains}
