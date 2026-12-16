'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {gap,project}=require('./pen-bridge')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function patch(m){
	return m.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,y]))
}
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[],rows=new Map()
	const used=new Set([...r.stems,...r.barlines,...r.beams,...r.symbols].flatMap(s=>s.lineIds||[]))
	for(const t of r.staves)for(const [i,row] of t.rows.entries())for(const k of row.lineIds)rows.set(k,[t.id,i])
	const nodes=new Map()
	for(const n of g.nodes){
		const k=xy(n).join()
		nodes.set(k,nodes.has(k)?null:n)
	}
	const tips=new Map()
	for(const s of r.stems){
		const tip=nodes.get(s.freePoint?.join())
		if(!tip||s.beams.length||s.beamCount||s.heads.length!==1)continue
		tips.set(tip.id,tips.has(tip.id)?null:s)
	}
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const rowAt=(n,s)=>only([...new Set(at.get(n.id).flatMap(e=>edges.get(e.id).map(k=>rows.get(k)).filter(p=>p?.[0]===s.staff).map(p=>p[1])))])
	function anchors(s,tip){
		const options=[],arms=at.get(tip.id)
		const stem=only(arms.filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))&&
			rowAt(g.nodes[end(e,tip.id)],s)!==undefined))
		const row=rowAt(tip,s)
		if(!stem||row===undefined||tip.masses.length)return options
		const shaftRow=rowAt(g.nodes[end(stem,tip.id)],s)
		if(shaftRow===undefined||shaftRow===row)return options
		// In the first reading a returning mark on the opposite side
		// of the staff crossing splits into two terminal strokes.
		for(const e of arms){
			if(e===stem)continue
			const fork=g.nodes[end(e,tip.id)],rest=at.get(fork.id).filter(t=>t!==e)
			if(fork.masses.length||rest.length!==2||rest.some(t=>g.nodes[end(t,fork.id)].degree!==1))continue
			const line=only(edges.get(e.id).filter(k=>!used.has(k)&&!rows.has(k)&&rest.every(t=>edges.get(t.id).includes(k))))
			if(line===undefined||!supported([stem,e,...rest],g.nodes,im))continue
			options.push({kind:'fork',x:fork.x,y:fork.y,edges:[e,...rest].map(t=>t.id),line})
		}
		// A detached mass must straddle the tip in staff order and
		// touch the next row away from the stem. Keep the gap explicit.
		for(const u of r.unexplained){
			if(u.kind!=='masă'||u.touches.stems.length||u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length)continue
			const label=only(u.touches.rows)
			if(!label||label[0]!==s.staff||label[1]!==row+Math.sign(row-shaftRow))continue
			const m=g.masses[u.id]
			if(!m||m.holes||r.heads.some(h=>h.mass===m.id||h.x===m.x&&h.y===m.y))continue
			const pixels=patch(m),pos=U(xy(tip))
			if(!pixels.some(p=>U(p)<pos)||!pixels.some(p=>U(p)>pos))continue
			const hole=gap(xy(tip),xy(m),im)
			if(!hole||!supported([stem],g.nodes,im)||!supported([{a:0,b:0,points:[xy(m)]}],[{pixels}],im))continue
			options.push({kind:'detached',mass:m.id,x:m.x,y:m.y,hole})
		}
		return options
	}
	for(const [id,s] of tips){
		if(!s)continue
		const root=nodes.get(s.headPoint?.join()),h=r.heads.find(h=>h.id===s.heads[0])
		if(!root||root.masses.length!==1||!h||only(h.stems)!==s.id||h.staff!==s.staff)continue
		const m=g.masses[root.masses[0]]
		if(m.x!==h.x||m.y!==h.y||r.links.accidentalHead?.some(t=>t.headId===h.id)||r.symbols.some(t=>t.heads?.includes(h.id)))continue
		for(const i of m.nodes)for(const first of at.get(i)||[]){
			if(i===root.id)continue
			const line=only(edges.get(first.id).filter(k=>!used.has(k)&&!rows.has(k)))
			if(line===undefined)continue
			const walk=[],seen=new Set()
			let v=i,e=first
			while(e&&!seen.has(v)){
				seen.add(v)
				walk.push(e)
				v=end(e,v)
				const t=tips.get(v)
				if(t&&t!==s&&s.staff===t.staff){
					const joint=[{pixels:root.pixels.concat(patch(m))},g.nodes[i]]
					if(!supported([{a:0,b:1,points:[xy(root)]}],joint,im)||!supported(walk,g.nodes,im))break
					const anchor=only(anchors(s,g.nodes[id]))
					if(!anchor)break
					out.push({stems:[s.id,t.id],head:h.id,pivot:m.id,anchor,line,edges:walk.map(e=>e.id),
						ends:[xy(g.nodes[i]),xy(g.nodes[v])],holes:[null,null]})
					break
				}
				e=only(at.get(v).filter(t=>t!==e&&edges.get(t.id).includes(line)))
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.line===q.line||p.stems.some(i=>q.stems.includes(i)))))
}

function apply({relations:r},p){
	const s=r.stems.find(t=>t.id===p.stems[0]),h=r.heads.find(t=>t.id===p.head)
	const link=r.links.headStem.find(t=>t.headId===h.id&&t.stemId===s.id)
	const signals=r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id))
	const prior=structuredClone({stem:s,head:h,link,signals})
	r.signals=r.signals.filter(t=>!signals.includes(t))
	const {x,y,mass,kind}=p.anchor
	r.heads[r.heads.indexOf(h)]={id:h.id,x,y,...(mass===undefined?{}:{mass}),staff:s.staff,stems:[s.id],
		size:[0,0],hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]}
	r.links.headStem[r.links.headStem.indexOf(link)]={headId:h.id,stemId:s.id,hypothesis:true,contact:kind}
	;[s.headPoint,s.freePoint]=[s.freePoint,s.headPoint]
	delete s.dir
	s.alternatives=s.alternatives.filter(t=>t.source!=='steag')
	project({r},p)
	const signal=r.signals.at(-1)
	signal.source='pen-mass-pivot'
	signal.priorAnchor=prior
	signal.note='Pata comună poate uni tija și grinda. Sensul anterior rămâne deschis.'
	r.beams.at(-1).edges=p.edges
	r.links.beamStem.find(t=>t.beamId===r.beams.at(-1).id&&t.stemId===s.id).contact='mass'
}
module.exports={candidates,apply}
