'use strict'
const {evidence,chain}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {cycle}=require('./accidental-cycle')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const sorted=a=>[...a].sort((a,b)=>a-b)
const ids=es=>sorted(es.map(e=>e.id))
const one=a=>a.length===1?a[0]:undefined
const overlap=(a,b)=>a?.some(i=>b.includes(i))

// Two ink masses on one face, each currently named as a different
// notehead. Test whether both apparent stems actually pass through the
// cycle and out the other side. Never cross a musical group boundary.
function pairs(ctx,im){
	const {g,r,rows}=ctx,{byId,incident,ink}=evidence(ctx,im)
	const owned=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const occupied=new Set(r.symbols.flatMap(s=>s.masses||[]))
	const items=new Map(r.unexplained.filter(t=>t.kind==='trăsătură').map(t=>[t.id,t]))
	for(const t of r.signals)for(const u of t.items||[]){
		if(u.kind==='masă')occupied.add(u.id)
		if(u.kind==='trăsătură')for(const i of items.get(u.id)?.edges||[])owned.add(i)
	}
	const heads=new Map()
	for(const m of g.masses){
		const h=one(r.heads.filter(h=>h.x===m.x&&h.y===m.y))
		if(h&&!occupied.has(m.id))heads.set(m.id,h)
	}
	const row=e=>e.lineIds.some(i=>rows.has(i)&&ink(i).includes(e))
	const out=[]
	for(const f of g.faces){
		const edges=f.boundary.edges.map(i=>byId.get(i))
		const key=i=>g.nodes[i].masses.length?-1-g.nodes[i].masses[0]:i
		const contract=e=>({a:key(e.a),b:key(e.b),e})
		const graph=edges.map(contract).filter(t=>t.a!==t.b)
		const c=cycle(graph)
		if(!c)continue
		const sites=unique(c.rim.flatMap(ends))
		if(sites.some(i=>c.rim.filter(t=>ends(t).includes(i)).length!==2))continue
		const ms=sorted(sites.filter(v=>v<0).map(v=>-1-v))
		if(ms.length!==2||ms.some(i=>!heads.has(i)))continue
		const hs=ms.map(i=>heads.get(i)),staff=hs[0].staff
		const hh=ids(hs),ss=sorted(unique(hs.flatMap(h=>h.stems)))
		if(hs.some(h=>h.staff!==staff||!h.stems.length)||overlap(hs[0].stems,hs[1].stems))continue
		const stems=r.stems.filter(s=>ss.includes(s.id))
		if(stems.length!==ss.length||stems.some(s=>s.staff!==staff||s.lineIds.length!==1||!hh.includes(one(s.heads))))continue
		const lines=sorted(unique(stems.map(s=>s.lineId)))
		if(lines.length!==2||r.stems.some(s=>!ss.includes(s.id)&&overlap(s.lineIds,lines)))continue
		const beam=one(r.beams.filter(b=>overlap(b.stems,ss)))
		if(!beam||beam.stems.some(i=>!ss.includes(i))||r.beamGroups.some(q=>overlap(q,ss)&&q.some(i=>!ss.includes(i))))continue
		if(!r.signals.some(t=>t.kind==='punte-deschisă'&&overlap(t.stems,ss)))continue
		if(r.signals.some(t=>(overlap(t.stems,ss)||overlap(t.heads,hh)||overlap(t.near,ss))&&
			(!['umplere-ambiguă','punte-deschisă','tije-pe-aceeași-parte'].includes(t.kind)||t.stems?.some(i=>!ss.includes(i))||t.heads?.some(i=>!hh.includes(i)))))continue
		if(r.links.accidentalHead.some(t=>hh.includes(t.head))||r.unexplained.some(t=>overlap(t.ledgerHeads,hh)))continue
		const rim=c.rim.map(t=>t.e)
		if(rim.some(row)||!rim.some(e=>beam.lineIds.some(i=>ink(i).includes(e))))continue
		const adjacent=v=>v<0?unique(g.masses[-1-v].nodes.flatMap(i=>incident[i])):incident[v]
		const sides=lines.map(i=>c.rim.filter(t=>ink(i).includes(t.e)))
		if(sides[0].some(t=>sides[1].includes(t)))continue
		const arms=[]
		for(const [k,side] of sides.entries()){
			const path=chain(side)
			if(!path)break
			for(const v of [path[0],path.at(-1)]){
				const arm=one(adjacent(v).filter(e=>!row(e)&&ink(lines[k]).includes(e)&&
					ends(contract(e)).some(w=>!sites.includes(w))))
				if(arm)arms.push(arm)
			}
		}
		if(unique(arms).length!==4)continue
		const all=[...rim,...arms]
		if(all.some(e=>owned.has(e.id)))continue
		const masses=ms.map(i=>g.masses[i])
		const pixels=masses.map(m=>({a:m.nodes[0],b:m.nodes[0],points:m.runs.flatMap(([y,a,b])=>
			Array.from({length:b-a+1},(_,i)=>[a+i,y]))}))
		if(!continuous([...all,...pixels],g.nodes,im))continue
		out.push({heads:hh,stems:ss,staff,beam:beam.id,face:f.id,masses:ms,lines,rim:ids(rim),arms:ids(arms)})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(overlap(c.heads,t.heads)||overlap([...c.rim,...c.arms],[...t.rim,...t.arms])))).sort((a,b)=>a.beam-b.beam)
}
module.exports={pairs}

// The next head's own stem contact must be the endpoint of a staff
// edge from the sign. Order breaks no ties and never crosses a bar.
function adjacentHeads(ctx,im,added){
	const {g,r,rows}=ctx,{byId,incident,ink,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const out=[]
	for(const t of added){
		const nodes=unique([...t.edges.flatMap(i=>ends(byId.get(i))),...t.masses.flatMap(i=>g.masses[i].nodes)])
		const us=nodes.map(i=>U(g.nodes[i])),left=Math.min(...us),right=Math.max(...us)
		const hs=r.heads.filter(h=>h.staff===t.staff).sort((a,b)=>U(a)-U(b))
		const h=hs.find(h=>U(h)>right),prior=hs.filter(h=>U(h)<left).at(-1)
		if(!h||!prior||!prior.stems.length||hs.some(q=>q!==h&&U(q)>=left&&U(q)<=U(h)))continue
		if(r.barlines.some(b=>b.staves?.includes(t.staff)&&b.U>=U(prior)&&b.U<=U(h)))continue
		if(r.links.accidentalHead.some(q=>q.head===h.id||q.symbol===t.id))continue
		const s=r.stems.find(s=>s.id===one(h.stems))
		if(!s?.headPoint||one(s.heads)!==h.id||s.staff!==h.staff)continue
		const p=one(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(!p||nodes.includes(p.id))continue
		const m=g.masses[one(p.masses)]
		if(!m||!m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b))continue
		const edge=one(incident[p.id].filter(e=>ends(e).some(v=>nodes.includes(v))&&
			e.lineIds.some(i=>rows.get(i)?.startsWith(t.staff+'/')&&ink(i).includes(e))))
		if(!edge||!valid([edge]))continue
		if(r.symbols.some(z=>z!==t&&z.staff===t.staff&&z.edges?.some(i=>ends(byId.get(i)).some(v=>U(g.nodes[v])>=left&&U(g.nodes[v])<=U(h)))))continue
		out.push({symbol:t.id,staff:t.staff,head:h.id,prior:prior.stems,contact:{edge:edge.id,mass:m.id,node:p.id},hypothesis:true})
	}
	return out.filter(t=>!out.some(q=>t!==q&&t.head===q.head))
}
module.exports.adjacentHeads=adjacentHeads
