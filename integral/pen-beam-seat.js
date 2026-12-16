'use strict'
const {pixels}=require('./gap-mass')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1],V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	const free=r.unexplained.filter(t=>t.kind==='masă'&&(!t.class||t.class==='cap-posibil')&&
		!r.symbols.some(q=>q.masses?.includes(t.id))&&!r.signals.some(q=>q.items?.some(i=>i.kind==='masă'&&i.id===t.id)))
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||!s.beams.length)continue
		const h=r.heads.find(q=>q.id===only(s.heads)&&only(q.stems)===s.id)
		const st=r.staves.find(t=>t.id===s.staff)
		const parent=only(r.beams.filter(t=>s.beams.includes(t.id)&&t.stems.includes(s.id)&&t.stems.length>1))
		if(!h||!st||!parent||r.links.accidentalHead?.some(q=>q.head===h.id))continue
		const peers=parent.stems.map(i=>r.stems.find(t=>t.id===i))
		if(peers.some(t=>!t?.freePoint||t.staff!==s.staff||U(point(t.freePoint))>U(point(s.freePoint))))continue
		const end=only(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(!end)continue
		const row=only(st.rows.filter(q=>end.through.some(p=>p.every(i=>edges.get(i).some(k=>q.lineIds.includes(k))))))
		const sign=Math.sign(V(end)-V(point(s.freePoint)))
		const next=row&&st.rows[st.rows.indexOf(row)+sign]
		if(!next||!sign)continue
		const loop=only(r.signals.filter(t=>t.proof?.rowLoop&&t.proof.primary===parent.id&&t.proof.stem===s.id&&t.heads?.includes(h.id)))
		const mass=g.masses[only(end.masses)]
		const island=mass&&only(g.edges.filter(e=>[e.a,e.b].every(j=>mass.nodes.includes(j)&&g.nodes[j].degree===1)))
		const proof=[]
		if(loop&&h.hollow){
			const t=loop.proof
			const parallel=(at.get(t.root)||[]).filter(e=>e.a+e.b===t.root+t.tip)
			if(parallel.length!==2||!parallel.some(e=>t.edges.includes(e.id))||
				!parallel.some(e=>e.lineIds.includes(t.level))||
				(U(h)-U(g.nodes[t.root]))*(U(h)-U(g.nodes[t.tip]))>0)continue
			proof.push(...parallel)
		}else if(mass&&island&&mass.x===h.x&&mass.y===h.y&&s.beams.length===1&&s.beamCount===1&&!s.alternatives?.length){
			const link=only((at.get(end.id)||[]).filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))&&
				!mass.nodes.includes(e.a+e.b-end.id)&&V(g.nodes[e.a+e.b-end.id])*sign>V(end)*sign))
			if(!link||!pixels(mass).every(([x,y])=>im.v[y*im.width+x]))continue
			proof.push(island,link)
		}else continue
		const barriers=[...r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U),...r.heads.filter(q=>q!==h&&q.staff===st.id).map(U)]
		const lo=Math.max(...barriers.filter(u=>u<U(h))),hi=Math.min(...barriers.filter(u=>u>U(h)))
		if(!Number.isFinite(lo)||!Number.isFinite(hi)||!(lo<U(end)&&U(end)<hi))continue
		const candidate=only(free.filter(q=>q.staves.includes(st.id)).map(q=>g.masses[q.id]).filter(m=>{
			if(m.holes||m.nodes.length!==2||!m.lobes.length||!(lo<U(m)&&U(m)<hi)||sign*(V(m)-V(end))<=0)return false
			const pair=only(m.through)
			return pair&&pair.length===2&&pair.every(i=>edges.get(i).some(k=>next.lineIds.includes(k)))&&
				m.nodes.every(j=>(at.get(j)||[]).some(e=>pair.includes(e.id)))
		}))
		if(!candidate||!pixels(candidate).every(([x,y])=>im.v[y*im.width+x])||!proof.every(e=>supported([e],g.nodes,im)))continue
		out.push({head:h.id,stem:s.id,parent:parent.id,mass:candidate.id,edges:proof.map(e=>e.id),
			...(!loop?{arm:mass.id,branch:island.id}:{})})
	}
	return out.filter(p=>out.every(t=>p===t||p.mass!==t.mass))
}
module.exports={candidates}
function apply(d,p){
	const {relations:r,res:{graph:g}}=d
	const h=r.heads.find(q=>q.id===p.head),s=r.stems.find(q=>q.id===p.stem),m=g.masses[p.mass]
	const link=r.links.headStem.find(t=>t.stemId===s.id&&t.headId===h.id)
	const retired=r.signals.filter(t=>t.heads?.includes(h.id)&&['contradicție-umplere','umplere-ambiguă'].includes(t.kind))
	const prior=structuredClone({head:h,link,signals:retired})
	r.signals=r.signals.filter(t=>!retired.includes(t))
	const source='pen-beam-seat'
	r.heads[r.heads.indexOf(h)]={id:h.id,staff:h.staff,stems:[s.id],mass:m.id,x:m.x,y:m.y,size:[0,0],hollow:false,
		pos:null,duration:null,alternatives:[],hypothesis:true,source}
	r.links.headStem[r.links.headStem.indexOf(link)]={headId:h.id,stemId:s.id,contact:'gap',hypothesis:true}
	r.signals.push({source,kind:'ancoră-ambiguă',heads:[h.id],stems:[s.id],proof:p,prior,hypothesis:true})
	if(p.branch!=null)require('./pen-group-review').apply(d,{...p,kind:'branch',edges:[p.branch],strokes:[]},source)
}
module.exports.apply=apply
