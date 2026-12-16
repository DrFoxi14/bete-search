'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {retire}=require('./pen-competing')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im,cycles=false){
	const g=res.graph,{at}=primitives(res),out=[]
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const V=n=>n.x*r.frame.n[0]+n.y*r.frame.n[1]
	const points=new Map()
	for(const n of g.nodes){
		const key=[n.x,n.y].join()
		points.set(key,points.has(key)?null:n)
	}
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.alternatives?.length)continue
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(t=>t.id===h?.staff)
		const f=points.get(s.freePoint.join()),a=points.get(s.headPoint.join())
		if(!h||!st||only(h.stems)!==s.id||!f||!a||f.masses.length||at.get(f.id)?.length!==1)continue
		if(!only(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===h.id)))continue
		if(Object.entries(r.links).some(([k,arr])=>k!=='headStem'&&Array.isArray(arr)&&arr.some(t=>
			t.head===h.id||t.headId===h.id||t.stem===s.id||t.stemId===s.id)))continue
		if(r.signals.some(t=>(t.stems?.includes(s.id)||t.heads?.includes(h.id))&&!(cycles&&['umplere-ambiguă','punct-ambiguu'].includes(t.kind)&&t.stems?.every(i=>i===s.id)&&t.heads?.every(i=>i===h.id)))||r.beams.some(t=>t.stems.includes(s.id)))continue
		const outside=(n,t)=>V(n)<t.rows[0].a+t.rows[0].b*U(n)?-1:V(n)>t.rows.at(-1).a+t.rows.at(-1).b*U(n)?1:0
		const outer=n=>outside(n,st)
		const side=outer(h)
		if(!side||outer(f)!==side)continue
		const nodes=new Set([f.id]),es=new Set(),masses=new Set()
		let isolated=true
		for(const v of nodes){
			if(outer(g.nodes[v])!==side){isolated=false;break}
			for(const i of g.nodes[v].masses){
				masses.add(i)
				for(const j of g.masses[i].nodes)nodes.add(j)
			}
			for(const e of at.get(v)||[]){
				es.add(e)
				nodes.add(e.a+e.b-v)
			}
		}
		if(!isolated||!nodes.has(a.id))continue
		const edges=[...es],ids=edges.map(e=>e.id)
		if(r.symbols.some(t=>t.edges?.some(i=>ids.includes(i))||t.masses?.some(i=>masses.has(i))||
			t.heads?.includes(h.id)||t.stems?.includes(s.id)))continue
		if(r.stems.some(q=>q!==s&&edges.some(e=>e.lineIds.some(i=>q.lineIds.includes(i)))))continue
		const leaves=[...nodes].filter(v=>at.get(v)?.length===1&&!g.nodes[v].masses.length)
		if(!cycles&&leaves.length!==2||!edges.every(e=>supported([e],g.nodes,im)))continue
		const ink=edges.flatMap(e=>e.points)
		for(const i of masses)ink.push(...pixels(g.masses[i]))
		if(!ink.every(([x,y])=>outer({x,y})===side&&im.v[Math.round(y)*im.width+Math.round(x)]))continue
		const other=g.nodes[leaves.find(v=>v!==f.id)]
		if(cycles){
			if(s.staff!==h.staff||masses.size!==1)continue
			// Collapse all ports of the sole connected ink mass.
			// The remaining connected multigraph has rank E - V + 1.
			const m=g.masses[only([...masses])]
			const rank=edges.length-nodes.size+new Set(m.nodes).size
			if(rank<2||!m.nodes.every(i=>nodes.has(i)))continue
			out.push({staff:h.staff,head:h.id,stem:s.id,edges:ids,masses:[m.id],leaves,rank,form:'cycles'})
			continue
		}
		if(s.staff!==h.staff){
			const lower=r.staves[r.staves.indexOf(st)+1]
			if(lower?.id!==s.staff||side!==1||!ink.every(([x,y])=>outside({x,y},lower)===-1))continue
		}
		const proof={staff:h.staff,head:h.id,stem:s.id,edges:ids,masses:[...masses],leaves}
		if(side===1&&h.hollow&&V(f)>V(h)&&!masses.size&&edges.length===nodes.size){
			// A single cycle with two pendant strokes at distinct ports.
			const ports=leaves.map(v=>{
				const e=at.get(v)[0]
				return e.a+e.b-v
			})
			if(!ports.includes(a.id)||ports[0]===ports[1]||!ports.every(v=>at.get(v).length===3))continue
			if(!supported(edges,g.nodes,im))continue
			out.push({...proof,form:'loop',ports})
		}else if(side===-1&&V(f)<V(h)&&V(other)>V(h)&&masses.size===1&&edges.length===2){
			const m=g.masses[only([...masses])]
			if(m.holes||m.x!==h.x||m.y!==h.y||!a.masses.includes(m.id)||!edges.every(e=>m.nodes.includes(e.a)||m.nodes.includes(e.b)))continue
			const next=r.heads.filter(q=>q.staff===s.staff&&U(q)>U(h)).sort((x,y)=>U(x)-U(y))
			const target=next[0]
			if(!target||next[1]&&U(next[1])===U(target)||h.pos==null||target.pos!==h.pos||target.stems.length!==1)continue
			if(r.barlines.some(b=>b.staves.includes(s.staff)&&b.U>=U(h)&&b.U<=U(target)))continue
			if(r.links.accidentalHead.some(q=>q.head===target.id||q.headId===target.id))continue
			if(ink.some(([x,y])=>U({x,y})>=U(target)))continue
			out.push({...proof,form:'prefix',target:target.id})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.target===q.head||p.edges.some(i=>q.edges.includes(i)))))
}
function apply({relations:r},p){
	const prior=retire(r,{heads:[p.head],stems:[p.stem]})
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),source=p.form==='cycles'?'pen-exterior-cycles':'pen-exterior-sign'
	const prefix=p.form==='prefix'
	r.symbols.push({id,source,kind:prefix?'bemol':'semn-nedecis',staff:p.staff,edges:p.edges,masses:p.masses,strokes:[],hypothesis:true,duration:null})
	if(prefix)r.links.accidentalHead.push({symbol:id,head:p.target,staff:p.staff,hypothesis:true,contact:'prefix'})
	r.signals.push({source,kind:'atribuire-ambiguă',staff:p.staff,symbol:id,heads:[],stems:[],proof:p,prior,
		readings:[...(p.form==='cycles'?['text','alterație']:[prefix?'bemol':'text']),'notă','neatribuit'],hypothesis:true})
}
module.exports={candidates,apply}
