'use strict'
const {primitives}=require('./pen-motifs')
const {pixels}=require('./gap-mass')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[],next=(e,j)=>g.nodes[e.a+e.b-j.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const on=(row,e)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1],V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură')
	const free=strokes.filter(t=>!used.has(t.id)&&t.assignedStem==null&&(!t.class||t.class==='candidat-tijă')&&
		!r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))
	const through=(n,e,f)=>n.through.some(p=>p.includes(e.id)&&p.includes(f.id))
	for(const st of r.staves){
		const band=p=>st.rows.filter(row=>V(p)>row.a+row.b*U(p)).length
		const crossed=(a,b)=>r.barlines.some(t=>t.staves.includes(st.id)&&a<=t.U&&t.U<=b)
		function record(es,p){
			const ids=es.map(e=>e.id),parts=free.filter(t=>t.edges.some(i=>ids.includes(i)))
			if(!ids.every(i=>parts.some(t=>t.edges.includes(i)))||parts.some(t=>!t.staves.includes(st.id)||t.edges.some(i=>!ids.includes(i)))||
				!supported(es,g.nodes,im))return
			out.push({...p,staff:st.id,edges:ids,strokes:parts.map(t=>t.id)})
		}
		for(const j of g.nodes.filter(n=>n.degree===3&&!n.masses.length)){
			const ends=arms(j.id).filter(e=>leaf(next(e,j)))
			if(ends.length!==2)continue
			const trunk=only(arms(j.id).filter(e=>!ends.includes(e)))
			const a=next(trunk,j)
			if(a.degree!==4||!ends.some(e=>through(j,e,trunk))||!edges.get(trunk.id).some(k=>ends.some(e=>edges.get(e.id).includes(k))))continue
			const link=only(arms(a.id).filter(e=>e!==trunk&&through(a,trunk,e)))
			if(!link)continue
			const b=next(link,a)
			if(b.degree!==4)continue
			const tail=only(arms(b.id).filter(e=>e!==link&&through(b,link,e)&&leaf(next(e,b))))
			if(!tail)continue
			const row=n=>only(st.rows.flatMap((t,i)=>n.through.some(p=>!p.includes(link.id)&&p.every(k=>on(t,g.edges[k])))?[i]:[]))
			if(row(b)-row(a)!==1||band(j)!==row(a)||band(next(tail,b))!==row(b)+1)continue
			if(!edges.get(link.id).some(k=>[trunk,tail].every(e=>edges.get(e.id).includes(k))))continue
			record([...ends,trunk,link,tail],{kind:'rest'})
		}
		for(const beam of r.beams){
			const ss=beam.stems.map(id=>r.stems.find(s=>s.id===id))
			if(ss.length<2||ss.some(s=>!s||s.staff!==st.id||!s.headPoint||!s.freePoint||!s.beams.includes(beam.id)))continue
			ss.sort((a,b)=>U(point(a.headPoint))-U(point(b.headPoint)))
			const head=s=>r.heads.find(h=>h.id===only(s.heads)&&only(h.stems)===s.id&&h.hollow===false)
			for(const [i,s] of ss.entries()){
				const left=ss[i-1]&&head(ss[i-1]),right=ss[i+1]&&head(ss[i+1])
				if(!left||!right||s.heads.length||crossed(U(left),U(right)))continue
				const origin=point(s.headPoint),tip=point(s.freePoint)
				const sign=Math.sign(V(origin)-V(tip))
				if(!sign||![ss[i-1],ss[i+1]].every(t=>sign*(V(head(t))-V(point(t.headPoint)))>0))continue
				for(const j of g.nodes.filter(n=>n.degree===4&&!n.masses.length&&U(left)<U(n)&&U(n)<U(right))){
					const ends=arms(j.id).filter(e=>leaf(next(e,j)))
					if(ends.length!==2)continue
					const line=only(edges.get(ends[0].id).filter(k=>edges.get(ends[1].id).includes(k)))
					if(line==null||st.rows.some(t=>t.lineIds.includes(line)))continue
					const body=only(arms(j.id).filter(e=>!ends.includes(e)&&edges.get(e.id).includes(line)))
					if(!body)continue
					const fork=next(body,j)
					if(fork.degree!==3)continue
					const tail=only(arms(fork.id).filter(e=>e!==body&&through(fork,body,e)&&leaf(next(e,fork))))
					if(!tail||!edges.get(tail.id).includes(line))continue
					const row=only(st.rows.filter(t=>[j,fork].every(n=>arms(n.id).some(e=>e!==body&&on(t,e)))))
					if(!row||sign*(V(next(tail,fork))-V(origin))<=0||Math.sign(V(j)-row.a-row.b*U(j))!==sign||
						Math.sign(V(fork)-row.a-row.b*U(fork))!==-sign)continue
					if(r.heads.some(h=>h.staff===st.id&&U(left)<U(h)&&U(h)<U(right)))continue
					const center={x:(j.x+fork.x)/2,y:(j.y+fork.y)/2}
					const example=ss.find(q=>q!==s&&r.signals.some(t=>t.kind==='punct-ambiguu'&&only(t.stems)===q.id))
					const dot=example&&only(r.unexplained.filter(t=>t.kind==='masă'&&t.staves.includes(st.id)&&!t.class)
						.map(t=>g.masses[t.id]).filter(m=>U(center)<U(m)&&U(m)<U(right)&&!m.nodes.length&&!m.holes&&
							[band(j),band(fork)].includes(band(m))&&pixels(m).every(([x,y])=>im.v[y*im.width+x])&&
							!r.symbols.some(t=>t.masses?.includes(m.id))&&!r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id))))
					record([...ends,body,tail],{kind:'head',stem:s.id,parent:beam.id,...center,...(dot?{dot:dot.id,example:example.id}:{})})
				}
			}
			if(ss.length!==2||!ss.every(s=>s.beams.length===1&&head(s)&&s.beamCount===1&&!s.alternatives?.length))continue
			const [a,b]=ss,lo=U(point(a.freePoint)),hi=U(point(b.freePoint))
			if(crossed(lo,hi)||!r.signals.some(t=>t.kind==='punct-ambiguu'&&only(t.stems)===a.id)||
				r.signals.some(t=>t.kind==='punct-ambiguu'&&t.stems.includes(b.id)))continue
			const sign=Math.sign(V(point(b.freePoint))-V(point(b.headPoint)))
			for(const t of free.filter(t=>t.edges.length===1&&t.staves.includes(st.id))){
				const e=g.edges[t.edges[0]],tips=[g.nodes[e.a],g.nodes[e.b]]
				if(!tips.every(leaf)||!tips.every(n=>lo<U(n)&&U(n)<hi&&
					ss.every(s=>sign*(V(n)-V(point(s.headPoint)))>0&&sign*(V(point(s.freePoint))-V(n))>0)))continue
				if(band(tips[0])!==band(tips[1])||!ss.every(s=>Math.abs(band(point(s.freePoint))-band(tips[0]))===1))continue
				record([e],{kind:'branch',stem:b.id,parent:beam.id})
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))&&(p.stem==null||t.stem!==p.stem)))
}
module.exports={candidates}
function apply({res,relations:r},p,source='pen-group-review'){
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const shared={hypothesis:true,source},staff=p.staff
	if(p.kind==='rest'){
		const id=next(r.symbols)
		r.symbols.push({...shared,id,staff,kind:'pauză-optime',edges:p.edges,masses:[],strokes:p.strokes,duration:null})
		r.signals.push({...shared,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof:p})
		return
	}
	const s=r.stems.find(t=>t.id===p.stem),before=structuredClone(s)
	if(p.kind==='head'){
		const id=next(r.heads)
		s.heads=[id]
		r.heads.push({...shared,id,staff,x:p.x,y:p.y,stems:[s.id],size:[0,0],hollow:false,pos:null,duration:null,alternatives:[]})
		r.links.headStem.push({stemId:s.id,headId:id,contact:'gap',hypothesis:true})
		if(p.dot!=null)r.signals.push({...shared,kind:'punct-ambiguu',heads:[id],stems:[s.id],dots:1,
			items:[{kind:'masă',id:p.dot}],readings:['fără punct','1 punct'],proof:p})
		r.signals.push({...shared,kind:'ancoră-ambiguă',heads:[id],stems:[s.id],before,proof:p})
		return
	}
	const e=res.graph.edges[p.edges[0]],a=res.graph.nodes[e.a],b=res.graph.nodes[e.b],id=next(r.beams)
	r.beams.push({...shared,id,lineIds:[],parent:p.parent,stems:[s.id],edges:p.edges,x1:a.x,y1:a.y,x2:b.x,y2:b.y})
	s.beams.push(id)
	s.alternatives=[{beamCount:2,source:shared.source}]
	r.links.beamStem.push({beamId:id,stemId:s.id,contact:'gap',hypothesis:true})
	const h=r.heads.find(q=>q.id===s.heads[0])
	r.signals.push({...shared,kind:'grindă-ambiguă',heads:s.heads,stems:[s.id],before,priorDuration:h.duration,proof:p})
	h.duration=null
}
module.exports.apply=apply
