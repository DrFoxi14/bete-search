'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const dot=([a,b],p)=>a*p.x+b*p.y
	const u=p=>dot(r.frame.d,p),v=p=>dot(r.frame.n,p)
	const point=([x,y])=>({x,y})
	const arms=j=>at.get(j)||[]
	const atHead=h=>only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
	const assigned=new Set([...r.symbols.flatMap(t=>t.masses||[]),...r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='masă').map(i=>i.id))])
	const free=r.unexplained.filter(t=>t.kind==='masă'&&!assigned.has(t.id)&&!t.staves.length&&
		!['heads','stems','beams','barlines','rows'].some(k=>t.touches[k].length)).map(t=>g.masses[t.id])
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(t=>t.id===s.staff)
		if(!h||h.hollow!==false||only(h.stems)!==s.id||!s.headPoint||!st)continue
		const base=only(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(!base)continue
		const exterior=p=>{
			const sides=st.rows.map(row=>Math.sign(v(p)-row.a-row.b*u(p)))
			return sides.every(k=>k===sides[0])?sides[0]:0
		}
		const peers=r.beams.filter(b=>s.beams.includes(b.id)&&b.stems.includes(s.id)).flatMap(b=>b.stems)
		const examples=r.stems.filter(t=>t!==s&&peers.includes(t.id)&&t.staff===s.staff&&t.headPoint).flatMap(t=>{
			const a=r.heads.find(q=>q.id===only(t.heads))
			const m=a&&atHead(a)
			if(!m||m.holes||a.hollow!==false||!exterior(a)||!m.nodes.some(j=>arms(j).some(e=>edges.get(e.id).some(k=>t.lineIds.includes(k)))))return []
			return [{stem:t.id,side:Math.sign(u(a)-u(point(t.headPoint))),outside:exterior(a),mass:m.id}]
		})
		const template=examples[0]
		if(!template?.side||examples.some(t=>t.side!==template.side||t.outside!==template.outside))continue
		const prior=atHead(h),path=[]
		let kind
		if(prior){
			const es=prior.nodes.flatMap(arms)
			if(assigned.has(prior.id)||prior.holes||es.length!==2||!prior.through.some(pair=>es.every(e=>pair.includes(e.id)))||
				!st.rows.some(row=>es.every(e=>edges.get(e.id).some(k=>row.lineIds.includes(k)))))continue
			if(template.side!==-1||u(prior)<=u(base)||arms(base.id).length!==1)continue
			if(!examples.some(t=>r.signals.some(q=>q.kind==='punct-ambiguu'&&q.stems.includes(t.stem))))continue
			path.push(...es)
			kind='row-mark'
		}else{
			const ledgers=r.unexplained.filter(t=>t.ledgerHeads?.includes(h.id)).flatMap(t=>t.edges||[])
			const exit=only(arms(base.id).filter(e=>!ledgers.includes(e.id)&&!edges.get(e.id).some(k=>s.lineIds.includes(k))))
			if(!exit||!arms(base.id).some(e=>ledgers.includes(e.id)))continue
			const fork=other(exit,base.id)
			if(!arms(fork).some(e=>ledgers.includes(e.id)))continue
			const pair=only(g.nodes[fork].through.filter(a=>a.includes(exit.id)))
			if(!pair)continue
			path.push(exit,g.edges[pair.find(k=>k!==exit.id)])
			kind='ledger'
		}
		const matches=[]
		for(const m of free){
			if(m.holes||exterior(m)!==template.outside||Math.sign(u(m)-u(base))!==template.side)continue
			const neighbor=r.staves[r.staves.indexOf(st)+template.outside]
			if(neighbor){
				const border=template.outside>0?neighbor.rows[0]:neighbor.rows.at(-1)
				if((v(m)-border.a-border.b*u(m))*template.outside>=0)continue
			}
			if(r.heads.some(t=>t!==h&&t.staff===s.staff&&(u(m)-u(t))*(u(h)-u(t))<=0))continue
			if(r.barlines.some(b=>b.staves.includes(s.staff)&&(u(m)-b.U)*(u(h)-b.U)<=0))continue
			const es=[...new Set(m.nodes.flatMap(arms))]
			if(!es.length||!pixels(m).every(([x,y])=>im.v[y*im.width+x])||!es.every(e=>supported([e],g.nodes,im)))continue
			if(kind==='ledger'){
				if(!edges.get(path[0].id).some(k=>path.concat(es).every(e=>edges.get(e.id).includes(k))))continue
			}else{
				const tail=only(es.filter(e=>!m.nodes.includes(e.a)||!m.nodes.includes(e.b)))
				if(!tail||!m.saddles.length||!examples.some(t=>g.masses[t.mass].saddles.length))continue
				const end=g.nodes[m.nodes.includes(tail.a)?tail.b:tail.a]
				if(end.degree!==1||u(end)<=u(m)||u(end)>=u(base))continue
			}
			if(!path.every(e=>supported([e],g.nodes,im)))continue
			matches.push({kind,head:h.id,stem:s.id,mass:m.id,examples,edges:path.concat(es).map(e=>e.id),...(prior?{mark:prior.id}:{})})
		}
		if(matches.length===1)out.push(matches[0])
	}
	return out.filter(p=>out.every(t=>t===p||p.mass!==t.mass))
}
function apply({res,relations:r},p){
	const m=res.graph.masses[p.mass],i=r.heads.findIndex(h=>h.id===p.head),prior=r.heads[i]
	const link=r.links.headStem.find(t=>t.headId===p.head&&t.stemId===p.stem)
	const st=r.staves.find(t=>t.id===prior.staff),row=st.rows[Math.floor(st.rows.length/2)]
	const project=([a,b])=>a*m.x+b*m.y,U=project(r.frame.d)
	const u=(U-st.U0)/st.S,v=(project(r.frame.n)-row.a-row.b*U)/st.S
	const ink=pixels(m)
	const size=[r.frame.d,r.frame.n].map(([a,b])=>{
		const coords=ink.map(([x,y])=>a*x+b*y)
		return (Math.max(...coords)-Math.min(...coords)+1)/st.S
	})
	const history={kind:'cap-reevaluat',source:'pen-beam-profile',proof:p,prior,link:{...link},signals:[]}
	r.heads[i]={id:p.head,staff:prior.staff,stems:[p.stem],x:m.x,y:m.y,u,v,size,area:ink.length/(st.S*st.S),
		pos:null,hollow:false,split:false,alternatives:[],hypothesis:true,duration:null}
	Object.assign(link,{v,pos:null,side:p.examples[0].side<0?'stânga':'dreapta',split:false})
	for(const t of r.signals)if(t.kind==='portativ-ambiguu'&&t.heads?.includes(p.head)){
		history.signals.push(structuredClone(t))
		for(const a of [t.given,...t.alternatives])if(a.pos)a.pos[t.heads.indexOf(p.head)]=null
	}
	r.signals.push(history)
	if(p.kind==='row-mark')r.signals.push({kind:'punct-ambiguu',source:history.source,heads:[p.head],stems:[p.stem],
		dots:1,items:[{kind:'masă',id:p.mark}],hypothesis:true,readings:['fără punct','1 punct']})
}
module.exports={candidates,apply}
