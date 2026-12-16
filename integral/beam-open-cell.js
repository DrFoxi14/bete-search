'use strict'
const {paths}=require('./beam-port-paths')
const {singlePath}=require('./chord-path')
const {sampled}=require('./anchor-cycle')
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function hooks(ctx,im){
	const {g,r,edges,rows}=ctx
	const candidates=[]
	for(const members of r.beamGroups){
		const bars=r.beams.filter(b=>b.stems.some(i=>members.includes(i)))
		if(bars.length!==2||bars.some(b=>b.lineIds.length!==1||rows.has(b.lineId)))continue
		const outer=bars.find(b=>b.stems.length===members.length&&members.every(i=>b.stems.includes(i)))
		const inner=bars.find(b=>b!==outer)
		if(!outer||inner.stems.length!==2||!inner.stems.every(i=>members.includes(i))||members.length===2)continue
		const sites=r.stems.filter(s=>members.includes(s.id))
		if(sites.length!==members.length||!sites.some(s=>s.beamCount!==s.beams.length))continue
		if(sites.some(s=>!s.heads.length||s.detachedEnd!=null||s.beamCount!==1||
			s.beams.length!==bars.filter(b=>b.stems.includes(s.id)).length||!s.beams.every(i=>bars.some(b=>b.id===i&&b.stems.includes(s.id)))))continue
		if(bars.some(b=>b.stems.some(i=>!r.links.beamStem.some(t=>t.stemId===i&&t.beamId===b.id))))continue
		if(r.signals.some(t=>t.stems?.some(i=>members.includes(i))&&['grindă-ambiguă','punte-deschisă','steag-ambiguu'].includes(t.kind)))continue
		candidates.push({sites,outer,inner})
	}
	if(!candidates.length)return []
	const traces=paths(ctx,im,candidates.map(t=>t.inner.id))
	const {incident,valid}=evidence(ctx,im)
	const xy=v=>[g.nodes[v].x,g.nodes[v].y]
	const arcs=es=>es.map(e=>({ends:ends(e),e}))
	const route=(es,a,b)=>{
		const p=singlePath(arcs(es),a,b)
		if(!p||!valid(p.route.map(t=>t.e)))return
		return {nodes:p.vertices,edges:p.route.map(t=>t.e.id)}
	}
	const out=[]
	for(const {sites,outer,inner} of candidates){
		const witnesses=traces.filter(p=>p.beam===inner.id)
		if(witnesses.length!==1)continue
		const [upper]=witnesses,es=edges.get(outer.lineId)
		const vs=sorted(es.flatMap(ends))
		const contacts=[]
		for(const s of sites){
			const shaft=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))].filter(e=>!upper.route.includes(e.id))
			const tips=sorted(shaft.flatMap(ends)).filter(v=>xy(v).every((n,i)=>n===s.freePoint?.[i]))
			if(tips.length!==1)break
			const [tip]=tips,port=upper.ports.find(t=>t.stem===s.id)
			if(port){
				const leg=route(shaft,port.node,tip)
				if(!leg||leg.edges.some(i=>port.shaft.includes(i)))break
				const open=!vs.includes(tip)
				if(open&&incident[tip].length!==1)break
				contacts.push({stem:s.id,tip,node:tip,leg,open})
			}else if(vs.includes(tip))contacts.push({stem:s.id,tip,node:tip})
			else{
				const joins=incident[tip].filter(e=>shaft.includes(e)&&vs.includes(e.a+e.b-tip))
				if(joins.length!==1||!valid(joins))break
				contacts.push({stem:s.id,tip,node:joins[0].a+joins[0].b-tip,extension:joins[0].id})
			}
		}
		if(contacts.length!==sites.length||contacts.filter(t=>t.open).length!==1)continue
		const gap=contacts.find(t=>t.open),joint=contacts.find(t=>t.leg&&!t.open)
		if(!joint||new Set(contacts.map(t=>t.node)).size!==contacts.length)continue
		const options=[]
		for(const leaf of vs.filter(v=>incident[v].length===1)){
			const ray=sampled({points:[xy(gap.tip),xy(leaf)]}).points
			const bits=ray.map(([x,y])=>im.v[Math.round(x)+im.width*Math.round(y)]?'1':'0').join('')
			if(!/^1+0+1+$/.test(bits))continue
			for(const last of contacts.filter(t=>!t.leg)){
				const lower=route(es,leaf,last.node)
				if(!lower||!contacts.every(t=>t.open||lower.nodes.includes(t.node)))continue
				const order=lower.nodes.filter(v=>contacts.some(t=>t.node===v))
				if(order[0]!==joint.node||lower.edges.some(i=>upper.route.includes(i)))continue
				if(contacts.some(t=>t.leg&&t.leg.nodes.some(v=>lower.nodes.includes(v)&&v!==t.tip)))continue
				if(r.symbols.some(t=>t.edges?.some(i=>lower.edges.includes(i))))continue
				options.push({upper,lower,outer:outer.id,leaf,tip:gap.tip,contacts:contacts.sort((a,b)=>a.stem-b.stem),stems:sorted(outer.stems)})
			}
		}
		if(options.length===1)out.push(options[0])
	}
	return out.sort((a,b)=>a.outer-b.outer)
}
function merge({r},proof){
	const stems=proof.stems,before=r.stems.filter(s=>stems.includes(s.id)&&s.beamCount!==s.beams.length)
	r.stems=r.stems.map(s=>{
		if(!before.includes(s))return s
		const alternatives=(s.alternatives||[]).filter(a=>a.beamCount!==s.beams.length)
		alternatives.push({beamCount:s.beamCount,source:'citire anterioară a punții'})
		return {...s,beamCount:s.beams.length,alternatives}
	})
	r.signals.push({kind:'grindă-ambiguă',source:'beam-open-cell',stems,proof,before,hypothesis:true,
		note:'Traseul comun se oprește înaintea unei tije. Contactul prin gol și durata rămân ipotetice.'})
}
module.exports={hooks,merge}
