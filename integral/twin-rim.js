'use strict'
const {cycle}=require('./accidental-cycle')
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
function encloses(g,es,f,im){
	const w=im.width,wall=new Set()
	let left=w,right=0,top=im.height,bottom=0
	for(const e of es)for(const [x,y] of [...e.points,...g.nodes[e.a].pixels,...g.nodes[e.b].pixels]){
		const a=Math.round(x),b=Math.round(y)
		left=Math.min(a,left);right=Math.max(a,right);top=Math.min(b,top);bottom=Math.max(b,bottom)
		wall.add(b*w+a)
	}
	const start=Math.round(f.x)+Math.round(f.y)*w
	if(im.v[start])return false
	const seen=new Set([start])
	for(const p of seen){
		const x=p%w,y=Math.floor(p/w)
		if(x<=left||x>=right||y<=top||y>=bottom)return false
		for(const j of [p-1,p+1,p-w,p+w])if(!wall.has(j))seen.add(j)
	}
	for(const [y,l,z] of f.runs)for(let x=l;x<=z;x++)if(!seen.has(y*w+x)||im.v[y*w+x])return false
	return true
}
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const unique=a=>[...new Set(a)]
const at=(n,[x,y])=>n.x===x&&n.y===y
function twins(ctx,im){
	const {g,r,rows,isolated}=ctx
	const {byId,ink,incident,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const staffEdges=e=>e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i))
	const rings=[]
	for(const f of g.faces){
		if(!f.runs.length||f.boundary.masses.length)continue
		// Complete the induced subgraph using only existing ink between boundary sites.
		const vs=new Set(f.boundary.edges.flatMap(i=>ends(byId.get(i))))
		const es=unique([...vs].flatMap(i=>incident[i])).filter(e=>vs.has(e.a)&&vs.has(e.b))
		const c=cycle(es)
		if(!c||c.rim.some(e=>claimed.has(e.id)||staffEdges(e).length))continue
		const sites=unique(c.rim.flatMap(ends))
		if(sites.length!==c.rim.length||!valid(c.rim)||!encloses(g,c.rim,f,im))continue
		rings.push({f,sites,rim:c.rim})
	}
	const options=[]
	for(const s of isolated){
		if(!s.headPoint||!s.freePoint||s.heads.length!==1)continue
		const h=r.heads.find(t=>t.id===s.heads[0])
		if(!h?.hollow||h.stems.length!==1||h.stems[0]!==s.id||s.staff!==h.staff)continue
		if(r.signals.some(t=>t.heads?.includes(h.id)||t.stems?.includes(s.id))||r.links.accidentalHead.some(t=>t.head===h.id))continue
		const links=r.links.headStem.filter(t=>t.stemId===s.id||t.headId===h.id)
		if(links.length!==1||links[0].headId!==h.id||links[0].stemId!==s.id)continue
		const staff=r.staves.find(t=>t.id===s.staff)
		const shaft=unique(s.lineIds.flatMap(ink)),path=chain(shaft)
		if(!staff||!path||!valid(shaft))continue
		if(!at(g.nodes[path[0]],s.headPoint))path.reverse()
		if(!at(g.nodes[path[0]],s.headPoint)||!at(g.nodes[path.at(-1)],s.freePoint))continue
		const band=f=>staff.rows.filter(l=>V(f)>l.a+l.b*U(f)).length
		for(const a of rings.filter(t=>t.sites.includes(path[0])))for(const b of rings){
			const shared=a.sites.filter(v=>b.sites.includes(v))
			if(shared.length!==1||b.sites.some(v=>path.includes(v))||a.sites.some(v=>path.slice(1).includes(v)))continue
			if((V(a.f)-V(h))*(V(b.f)-V(h))>=0||Math.abs(band(a.f)-band(b.f))!==1)continue
			const row=s.staff+'/'+Math.min(band(a.f),band(b.f))
			const crossing=incident[shared[0]].filter(e=>staffEdges(e).includes(row)&&valid([e]))
			if(!crossing.length||!valid([...shaft,...a.rim,...b.rim]))continue
			options.push({head:h.id,stem:s.id,faces:[a.f.id,b.f.id],joint:shared[0],row,
				crossing:ids(crossing),shaft:ids(shaft),rims:[ids(a.rim),ids(b.rim)]})
		}
	}
	return options.filter(a=>!options.some(b=>a!==b&&(a.head===b.head||a.faces.some(i=>b.faces.includes(i))))).sort((a,b)=>a.head-b.head)
}
module.exports={twins}
