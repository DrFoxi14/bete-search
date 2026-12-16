'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function turns(ctx,im){
	const {g,r,rows,isolated}=ctx
	const {incident,ink,valid}=evidence(ctx,im)
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const at=(i,p)=>g.nodes[i].x===p[0]&&g.nodes[i].y===p[1]
	const occupied=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const items=r.signals.flatMap(t=>t.items||[])
	const usedMass=new Set([...r.symbols.flatMap(t=>t.masses||[]),...items.filter(t=>t.kind==='masă').map(t=>t.id)])
	for(const t of r.unexplained)if(t.kind==='trăsătură'&&items.some(a=>a.kind===t.kind&&a.id===t.id))
		for(const id of t.edges||[])occupied.add(id)
	const options=[]
	function route(s){
		const es=unique(s.lineIds.flatMap(ink)),sites=unique(es.flatMap(ends))
		const roots=sites.filter(i=>at(i,s.headPoint)),tips=sites.filter(i=>at(i,s.freePoint))
		if(roots.length!==1||tips.length!==1)return
		const [root]=roots,[tip]=tips
		const path=singlePath(es.map(e=>({ends:ends(e),e})),root,tip)
		if(!path||path.vertices.slice(1).some(i=>g.nodes[i].masses.length))return
		const edges=path.route.map(t=>t.e)
		if(!valid(edges))return
		return {root,tip,edges,sites:path.vertices}
	}
	const singles=isolated.filter(s=>s.heads.length===1&&s.headPoint&&s.freePoint)
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	function* candidates(){
		for(const h of r.heads){
			if(h.stems?.length!==2)continue
			const ss=singles.filter(s=>h.stems.includes(s.id)&&s.heads[0]===h.id)
			if(ss.length===2)yield {h,ss:ss.sort((a,b)=>V(a.freePoint)-V(b.freePoint))}
		}
		// Traverse both arms from the common mass, without changing the source stems.
		for(const signal of r.signals){
			if(signal.kind!=='cap-lipit-sens'||signal.stems?.length!==1||signal.masses?.length!==1)continue
			const b=singles.find(s=>s.id===signal.stems[0])
			if(!b||signal.heads?.length!==1||signal.heads[0]!==b.heads[0])continue
			const peer=heads.get(b.heads[0]),m=g.masses[signal.masses[0]]
			if(!m||peer?.stems?.length!==1||peer.stems[0]!==b.id||!m.nodes.some(i=>at(i,b.freePoint)))continue
			for(const a of singles){
				const h=heads.get(a.heads[0])
				if(a===b||h?.stems?.length!==1||h.stems[0]!==a.id||peer.staff!==h.staff)continue
				if(m.nodes.some(i=>at(i,a.headPoint)))yield {h,peer,signal,ss:[a,{...b,headPoint:b.freePoint,freePoint:b.headPoint}]}
			}
		}
	}
	for(const {h,peer,signal,ss} of candidates()){
		const [a,b]=ss,owners=peer?[h.id,peer.id]:[h.id],stems=[a.id,b.id]
		if(ss.some(s=>s.staff!==h.staff))continue
		if(r.links.accidentalHead.some(t=>owners.includes(t.head))||r.links.beamStem.some(t=>stems.includes(t.stemId)))continue
		if(r.signals.some(t=>t!==signal&&(t.heads?.some(i=>owners.includes(i))||t.stems?.some(i=>stems.includes(i)))&&
			(peer||t.kind!=='umplere-ambiguă'||t.heads?.length!==1||!t.stems?.every(i=>stems.includes(i)))))continue
		if(a.lineIds.some(i=>b.lineIds.includes(i)))continue
		// In the staff frame, the order at the two contacts reverses
		// at the tips. Keep the two-voice reading in the conflict record.
		if(!(V(a.freePoint)<V(a.headPoint)&&V(a.headPoint)<V(b.headPoint)&&V(b.headPoint)<V(b.freePoint)))continue
		if((U(b.headPoint)-U(a.headPoint))*(U(b.freePoint)-U(a.freePoint))>=0)continue
		const up=route(a),down=route(b)
		if(!up||!down||up.sites.some(i=>down.sites.includes(i)))continue
		const masses=g.nodes[up.root].masses.filter(i=>g.nodes[down.root].masses.includes(i)&&
			g.masses[i].runs.some(([y,x,z])=>y===Math.round(h.y)&&x<=Math.round(h.x)&&Math.round(h.x)<=z))
		if(masses.length!==1||usedMass.has(masses[0]))continue
		const m=g.masses[masses[0]]
		const internal=unique(m.nodes.flatMap(i=>incident[i])).filter(e=>ends(e).every(i=>m.nodes.includes(i)))
		const external=[...up.edges,...down.edges]
		const lane=e=>e.lineIds.some(i=>rows.get(i)?.startsWith(h.staff+'/'))
		const extra=i=>incident[i].filter(e=>!external.includes(e)&&!internal.includes(e)&&!lane(e))
		if(up.sites.some(i=>extra(i).length)||down.sites.slice(0,-1).some(i=>extra(i).length))continue
		const contacts=path=>unique(path.sites.flatMap(i=>incident[i].filter(e=>lane(e)&&!external.includes(e))))
		const top=contacts(up),bottom=contacts(down)
		if(!top.length||!bottom.length||!top.every(e=>valid([e]))||!bottom.every(e=>valid([e])))continue
		if(peer){
			if(m.id!==signal.masses[0]||incident[down.tip].length!==2)continue
			const tail=extra(down.tip)
			if(tail.length!==1)continue
			const [first]=tail,cross=first.a+first.b-down.tip
			const sides=incident[cross].filter(lane),others=extra(cross).filter(e=>e!==first)
			if(sides.length!==2||others.length!==1||lane(first)||g.nodes[cross].masses.length)continue
			const [last]=others,end=last.a+last.b-cross
			if(incident[end].length!==1||g.nodes[end].masses.length)continue
			const paired=(x,y)=>g.nodes[cross].through?.some(t=>t.includes(x.id)&&t.includes(y.id))
			if(!paired(first,last)||!paired(...sides)||!valid(sides))continue
			if(!first.lineIds.some(i=>ctx.free(i)&&ink(i).includes(last)))continue
			down.edges.push(first,last)
			external.push(first,last)
			bottom.push(...sides)
		}
		const runs=m.runs.map(([y,x,z])=>({a:up.root,b:down.root,points:[[x,y],[z,y]]}))
		const proof=[...external,...internal]
		if(proof.some(e=>occupied.has(e.id))||!valid([...proof,...runs]))continue
		options.push({head:h.id,...(peer?{pair:owners}:{}),stems,staff:h.staff,retained:[],proof:{
			kind:'rest-turn',mass:m.id,up:ids(up.edges),down:ids(down.edges),internal:ids(internal),contacts:ids(unique([...top,...bottom]))}})
	}
	const owned=c=>[...c.proof.up,...c.proof.down,...c.proof.internal]
	return options.filter(c=>!options.some(t=>t!==c&&(t.stems.some(i=>c.stems.includes(i))||t.proof.mass===c.proof.mass||owned(t).some(i=>owned(c).includes(i)))))
		.flatMap(c=>c.pair?c.pair.map((head,j)=>({...c,head,stems:[c.stems[j]]})):[c])
}
module.exports={turns}
