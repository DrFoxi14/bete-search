'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const xy=n=>[n.x,n.y]
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const dot=([a,b],[x,y])=>a*x+b*y
	const U=p=>dot(r.frame.d,p),V=p=>dot(r.frame.n,p)
	const used=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds))
	const reserved=new Set(r.symbols.flatMap(q=>q.edges||[]))
	const leaf=i=>at.get(i)?.length===1&&!g.nodes[i].masses.length
	for(const s of r.stems){
		if(s.heads.length||!s.headPoint||!s.freePoint||!s.beams.length)continue
		const st=r.staves.find(t=>t.id===s.staff)
		if(!st)continue
		const ids=new Set(r.beams.filter(b=>s.beams.includes(b.id)&&b.stems.includes(s.id)).flatMap(b=>b.stems))
		const peers=r.stems.filter(t=>ids.has(t.id)&&t!==s)
		const dir=Math.sign(V(s.headPoint)-V(s.freePoint))
		const profile=peers.map(t=>{
			const h=r.heads.find(q=>q.id===only(t.heads))
			if(!t.headPoint||!t.freePoint||!h||only(h.stems)!==t.id||h.staff!==s.staff||t.staff!==s.staff||
				dir*(V(t.headPoint)-V(t.freePoint))<=0||dir*(V(xy(h))-V(t.headPoint))<=0)return
			return {stem:t.id,head:h.id,side:Math.sign(U(xy(h))-U(t.headPoint))}
		})
		const side=profile[0]?.side
		if(!side||profile.some(t=>t?.side!==side))continue
		const start=side*U(s.headPoint)
		const stops=[...r.stems.filter(t=>t.staff===s.staff&&t.headPoint).map(t=>U(t.headPoint)),
			...r.heads.filter(h=>h.staff===s.staff).map(h=>U(xy(h))),...r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U)]
		const end=Math.min(...stops.map(u=>u*side).filter(u=>u>start))
		if(!Number.isFinite(end))continue
		const inside=p=>side*U(p)>start&&side*U(p)<end&&dir*(V(p)-V(s.headPoint))>0
		const interior=p=>V(p)>st.rows[0].a+st.rows[0].b*U(p)&&V(p)<st.rows.at(-1).a+st.rows.at(-1).b*U(p)
		const paths=[]
		for(const e of g.edges){
			if(!leaf(e.a)&&!leaf(e.b))continue
			if(!e.points.every(inside))continue
			if(leaf(e.a)&&leaf(e.b)){
				if(!e.points.every(interior))continue
				paths.push({path:[e],proof:[e],point:e.points[Math.floor(e.points.length/2)]})
				continue
			}
			const v=leaf(e.a)?e.b:e.a,es=at.get(v)
			if(es.length!==4||g.nodes[v].masses.length)continue
			const f=only(es.filter(q=>q!==e&&leaf(q.a+q.b-v)&&q.points.every(inside)))
			if(!f||e.id>=f.id)continue
			const pair=es.filter(q=>q!==e&&q!==f)
			if(!st.rows.some(row=>pair.every(q=>row.lineIds.some(i=>edges.get(q.id).includes(i)))))continue
			paths.push({path:[e,f],proof:es,point:xy(g.nodes[v])})
		}
		for(const {path,proof,point:[x,y]} of paths){
			if(proof.some(e=>reserved.has(e.id)||edges.get(e.id).some(i=>used.has(i)))||!supported(proof,g.nodes,im))continue
			if(!im.v[Math.round(y)*im.width+Math.round(x)])continue
			out.push({staff:st.id,stem:s.id,heads:[{x,y}],profile,path:path.map(e=>e.id),edges:proof.map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||q.path.some(i=>p.path.includes(i)))))
}
function apply(input,p){
	const r=input.relations,s=r.stems.find(t=>t.id===p.stem)
	if(!s||s.heads.length)throw Error('Detached head requires an empty stem')
	const prior=structuredClone(s),id=1+Math.max(-1,...r.heads.map(h=>h.id))
	const {x,y}=p.heads[0]
	const source='pen-detached-profile'
	r.heads.push({id,x,y,staff:p.staff,stems:[s.id],size:[0,0],pos:null,duration:null,alternatives:[{fill:'unresolved'}],hypothesis:true,source})
	s.heads.push(id)
	s.hypothesis=true
	r.links.headStem.push({stemId:s.id,headId:id,contact:'detached',hypothesis:true})
	r.signals.push({source,kind:'atribuire-ambiguă',heads:[id],stems:[s.id],hypothesis:true,prior,proof:p})
}
module.exports={candidates,apply}
