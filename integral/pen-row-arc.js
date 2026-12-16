'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const pair=(n,a,b)=>n.through.some(t=>t.includes(a.id)&&t.includes(b.id))
	const along=(n,e)=>only(arms(n).filter(q=>q!==e&&pair(n,e,q)))
	const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const point=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&!used.has(t.id))
	const own=path=>strokes.filter(t=>t.edges.some(i=>path.includes(i)))
	function record(st,path,extra){
		const ids=path.map(e=>e.id)
		if(new Set(ids).size!==ids.length||!supported(path,g.nodes,im))return
		if(r.symbols.some(q=>q.edges?.some(i=>ids.includes(i))))return
		const us=path.flatMap(e=>[e.a,e.b].map(i=>g.nodes[i].x*r.frame.d[0]+g.nodes[i].y*r.frame.d[1]))
		if(r.barlines.some(b=>b.staves.includes(st.id)&&Math.min(...us)<=b.U&&b.U<=Math.max(...us)))return
		out.push({staff:st.id,edges:ids,...extra})
	}
	for(const b of r.beams.filter(t=>t.stems.length===2)){
		for(const id of b.stems){
			const s=r.stems.find(t=>t.id===id),q=r.stems.find(t=>t.id===b.stems.find(k=>k!==id))
			if(!s||!q||s.staff!==q.staff||![s,q].every(t=>only(t.beams)===b.id&&t.beamCount===1&&t.heads.length===1&&t.inkPath))continue
			if(!r.signals.some(t=>t.kind==='tijă-din-punte'&&only(t.stems)===q.id))continue
			if(r.signals.some(t=>t.kind!=='tijă-din-punte'&&(t.stems?.includes(q.id)||t.heads?.includes(q.heads[0]))||t.beams?.includes(b.id)))continue
			if(![s,q].every(t=>r.heads.some(h=>h.id===t.heads[0]&&only(h.stems)===t.id&&!h.hollow)))continue
			const st=r.staves.find(t=>t.id===s.staff),a=point(s.freePoint),z=point(q.freePoint),tip=point(q.headPoint)
			if(!st||a?.degree!==2||z?.degree!==2||!tip||!leaf(tip))continue
			const cap=only(arms(a).filter(e=>other(a,e)===z&&on(e,b)))
			if(!cap)continue
			const left=only(arms(a).filter(e=>e!==cap)),right=only(arms(z).filter(e=>e!==cap))
			const x=other(a,left),y=other(z,right),tail=along(y,right),next=along(x,left)
			if(!tail||other(y,tail)!==tip||!next||!on(left,s)||!on(right,q))continue
			const link=only(arms(x).filter(e=>other(x,e)===y))
			if(!link||!along(x,link)||!along(y,link))continue
			const fork=other(x,next),body=along(fork,next)
			if(!body||fork.degree!==3)continue
			const branch=only(arms(fork).filter(e=>e!==body&&e!==next))
			const end=other(fork,body),mid=other(fork,branch)
			if(mid.degree!==2||!along(end,body))continue
			const finish=only(arms(mid).filter(e=>e!==branch)),to=other(mid,finish)
			const cross=only(arms(end).filter(e=>other(end,e)===to))
			if(!cross||to.degree!==3||!along(end,cross)||!along(to,cross))continue
			if(!st.rows.some((row,i)=>on(link,row)&&st.rows.some((t,j)=>Math.abs(i-j)===1&&on(cross,t))))continue
			const inner=only(own([branch.id]))
			if(!inner||only(inner.edges)!==branch.id||only(inner.touches?.heads||[])!==q.heads[0]||
				only(inner.touches?.stems||[])!==s.id||r.links.accidentalHead.some(t=>t.head===q.heads[0]))continue
			if(r.beamGroups.some(a=>a.includes(q.id)&&(a.length!==2||!a.includes(s.id))))continue
			if(r.unexplained.some(t=>t!==inner&&(t.touches?.heads?.includes(q.heads[0])||t.touches?.stems?.includes(q.id)||t.touches?.beams?.includes(b.id))))continue
			record(st,[left,cap,right,tail,link,next,body,branch,finish,cross],{kind:'flags',stem:s.id,peer:q.id,
				beam:b.id,inner:inner.id,outer:[cap.id,right.id,tail.id]})
		}
	}
	for(const t of strokes){
		if(t.edges.length!==2)continue
		for(const i of t.edges){
			const hook=g.edges[i],start=only([g.nodes[hook.a],g.nodes[hook.b]].filter(leaf))
			if(!start)continue
			const fork=other(start,hook),link=along(fork,hook)
			if(fork.degree!==3||!link||!t.edges.includes(link.id))continue
			const j=other(fork,link)
			if(j.degree!==3||j.through.length)continue
			for(const st of r.staves.filter(s=>t.staves.includes(s.id))){
				for(const [k,row] of st.rows.entries()){
					if(!on(link,row)||!st.rows[k+2]||!arms(fork).some(e=>e!==link&&e!==hook&&on(e,row)))continue
					for(const arm of arms(j).filter(e=>e!==link)){
						const mid=other(j,arm),down=along(mid,arm)
						if(!down||mid.degree!==4||!arms(mid).some(e=>e!==arm&&e!==down&&on(e,st.rows[k+1])))continue
						const bend=other(mid,down)
						if(bend.degree!==2)continue
						const last=only(arms(bend).filter(e=>e!==down)),end=other(bend,last)
						if(end.degree!==3||!arms(end).every(e=>e===last||on(e,st.rows[k+2])&&along(end,e)))continue
						const exit=only(arms(j).filter(e=>e!==link&&e!==arm)),q=other(j,exit)
						if(q.degree!==2||!arms(q).some(e=>e!==exit&&on(e,row)))continue
						const path=[hook,link,arm,down,last],ids=path.map(e=>e.id),parts=own(ids)
						if(!ids.every(i=>parts.some(u=>u.edges.includes(i)))||parts.some(u=>u.edges.some(i=>!ids.includes(i))||u.touches?.stems?.length))continue
						record(st,path,{kind:'rest',strokes:parts.map(u=>u.id)})
					}
				}
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply({relations:r,res},p){
	const source='pen-row-arc',next=a=>1+Math.max(-1,...a.map(t=>t.id))
	if(p.kind==='rest'){
		const id=next(r.symbols)
		r.symbols.push({id,source,kind:'pauză-optime',staff:p.staff,edges:p.edges,strokes:p.strokes,
			masses:[],hypothesis:true,duration:null})
		r.signals.push({source,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof:p,hypothesis:true})
		return
	}
	const s=r.stems.find(t=>t.id===p.stem),peer=r.stems.find(t=>t.id===p.peer)
	const h=r.heads.find(t=>t.id===s.heads[0]),other=r.heads.find(t=>t.id===peer.heads[0])
	const stroke=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.inner)
	const prior={stem:structuredClone(s),peer,other,duration:h.duration,stroke:structuredClone(stroke),
		beam:r.beams.find(t=>t.id===p.beam),groups:r.beamGroups.filter(a=>a.includes(p.peer)),
		links:r.links.beamStem.filter(t=>t.beamId===p.beam),headLinks:r.links.headStem.filter(t=>t.stemId===p.peer),
		signals:r.signals.filter(t=>t.stems?.includes(p.peer)||t.heads?.includes(other.id))}
	r.beams=r.beams.filter(t=>t.id!==p.beam)
	r.stems=r.stems.filter(t=>t!==peer)
	r.heads=r.heads.filter(t=>t!==other)
	r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==p.beam)
	r.links.headStem=r.links.headStem.filter(t=>t.stemId!==p.peer)
	r.beamGroups=r.beamGroups.filter(a=>!a.includes(p.peer))
	r.signals=r.signals.filter(t=>!prior.signals.includes(t))
	s.beams=[]
	s.beamCount=0
	h.duration=null
	stroke.touches.heads=[]
	const id=next(r.unexplained)
	r.unexplained.push({id,kind:'trăsătură',source,edges:p.outer,staves:[s.staff],
		lineIds:[...new Set(p.outer.flatMap(i=>res.graph.edges[i].lineIds))]})
	const common={source,kind:'steag-ambiguu',heads:[h.id],stems:[s.id],proof:p,hypothesis:true}
	r.signals.push({...common,flags:1,items:[{kind:'trăsătură',id}],prior},
		{...common,flags:2,items:[{kind:'trăsătură',id:p.inner}]})
}
module.exports.apply=apply
