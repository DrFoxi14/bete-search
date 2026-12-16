'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[],node=(e,j)=>g.nodes[other(e,j)]
	const on=(t,e)=>edges.get(e.id).some(k=>t.lineIds.includes(k))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const port=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const stem=i=>r.stems.find(s=>s.id===i)
	const head=s=>r.heads.find(h=>h.id===only(s.heads)&&only(h.stems)===s.id)
	const flag=s=>only(r.signals.filter(t=>t.kind==='steag-ambiguu'&&only(t.stems)===s.id))
	const strokes=t=>r.unexplained.filter(u=>u.kind==='trăsătură'&&t.items?.some(i=>i.kind===u.kind&&i.id===u.id)).flatMap(u=>u.edges)
	for(const group of r.signals.filter(t=>t.kind==='punte-deschisă'&&t.near?.length===2)){
		const pair=group.near.map(stem)
		if(pair.some(q=>!q||!head(q)||!flag(q)||q.beams.length||q.beamCount))continue
		const outer=only(pair.filter(q=>head(q).hollow===true)),sign=only(pair.filter(q=>head(q).hollow===false))
		if(!outer||!sign||outer.staff!==sign.staff)continue
		const st=r.staves.find(t=>t.id===outer.staff)
		const base=port(outer.headPoint),tip=port(outer.freePoint),mark=port(sign.headPoint)
		if(!base||!tip||!mark||tip.degree!==1)continue
		const loop=only(g.faces.filter(f=>f.runs.length&&f.boundary.edges.length===2&&f.boundary.edges.every(i=>arms(base.id).includes(g.edges[i]))))
		if(!loop)continue
		const rim=loop.boundary.edges.map(i=>g.edges[i]),joint=node(rim[0],base.id)
		if(other(rim[1],base.id)!==joint.id)continue
		const glyph=strokes(flag(sign))
		const face=only(g.faces.filter(f=>f.runs.length&&glyph.length&&glyph.every(i=>f.boundary.edges.includes(i))&&
			arms(mark.id).every(e=>f.boundary.edges.includes(e.id))))
		if(!face||!arms(mark.id).some(e=>on(sign,e)))continue
		const parent=only(r.beams.filter(b=>b.stems.length>=2&&b.stems.every(i=>group.stems.includes(i))&&b.optionalRung==null&&
			b.stems.every(i=>stem(i)?.staff===st.id&&stem(i).freePoint)))
		if(!parent)continue
		const anchors=parent.stems.map(i=>port(stem(i).freePoint))
		if(anchors.some(t=>!t))continue
		const link=only(arms(joint.id).filter(e=>anchors.includes(node(e,joint.id))))
		if(!link)continue
		const near=node(link,joint.id)
		if(!joint.through.some(p=>p.includes(link.id))||!near.through.some(p=>p.includes(link.id)))continue
		const spur=g.edges[only(strokes(flag(outer)))]
		if(!spur)continue
		const fork=only([spur.a,spur.b].filter(i=>g.nodes[i].degree===3&&arms(i).some(e=>other(e,i)===base.id)))
		if(fork==null||node(spur,fork).degree!==1)continue
		const foot=only(arms(fork).filter(e=>other(e,fork)===base.id)),neck=only(arms(fork).filter(e=>e!==foot&&e!==spur))
		if(!neck||!g.nodes[fork].through.some(p=>p.includes(foot.id)&&p.includes(neck.id)))continue
		const cross=node(neck,fork),shaft=only(arms(tip.id))
		if(!shaft||other(shaft,tip.id)!==cross.id||![neck,foot,shaft].every(e=>on(outer,e)))continue
		const row=only(st.rows.filter(t=>cross.through.some(p=>p.every(i=>on(t,g.edges[i])))))
		if(!row)continue
		const h=head(sign),lo=Math.min(...anchors.map(U)),hi=Math.max(...anchors.map(U))
		if((U(h)-hi)*(U(h)-lo)<=0||r.barlines.some(b=>b.staves.includes(st.id)&&(U(h)-b.U)*(U(near)-b.U)<=0))continue
		if(r.heads.some(q=>q.staff===st.id&&!q.stems.some(i=>parent.stems.includes(i))&&q!==head(outer)&&q!==h&&(U(q)-U(near))*(U(q)-U(h))<0))continue
		const middle=only(group.stems.filter(i=>!parent.stems.includes(i)).map(stem))
		if(!middle||middle.staff!==st.id||middle.beams.length||!middle.freePoint||!head(middle)||flag(middle))continue
		const end=port(middle.freePoint)
		if(!end||end.degree!==1||U(end)<=lo||U(end)>=hi)continue
		const leg=only(arms(end.id)),junction=node(leg,end.id)
		if(!on(middle,leg)||junction.degree!==4)continue
		const along=only(junction.through.filter(p=>p.every(i=>on(row,g.edges[i]))))
		if(!along)continue
		const branch=only(along.map(i=>g.edges[i]).filter(e=>node(e,junction.id).degree===2))
		if(!branch)continue
		const a=node(branch,junction.id),body=only(arms(a.id).filter(e=>e!==branch&&!on(row,e)))
		if(!body)continue
		const b=node(body,a.id)
		if(b.degree!==2||!arms(b.id).some(e=>on(row,e)&&arms(other(e,b.id)).some(t=>t!==e&&anchors.includes(node(t,other(e,b.id))))))continue
		const path=[link,...rim,foot,spur,neck,shaft],inner=[leg,branch,body]
		if(![path,inner,glyph.map(i=>g.edges[i])].every(es=>supported(es,g.nodes,im)))continue
		out.push({outer:outer.id,sign:sign.id,head:h.id,retired:head(outer).id,staff:st.id,parent:parent.id,middle:middle.id,
			loop:loop.id,face:face.id,arms:[spur.id,body.id],edges:[...path,...inner].map(e=>e.id),glyph})
	}
	return out.filter(p=>out.every(t=>p===t||p.parent!==t.parent&&p.outer!==t.outer&&p.sign!==t.sign))
}
module.exports={candidates}
function apply({res,relations:r},p){
	const outer=r.stems.find(s=>s.id===p.outer),mid=r.stems.find(s=>s.id===p.middle)
	const h=r.heads.find(q=>q.id===p.head),parent=r.beams.find(b=>b.id===p.parent)
	const affected=t=>t.stems?.some(i=>i===p.outer||i===p.sign)||t.heads?.includes(p.retired)
	const before=structuredClone({stems:r.stems.filter(s=>[p.outer,p.middle,p.sign].includes(s.id)),
		heads:r.heads.filter(q=>[p.head,p.retired,...mid.heads].includes(q.id)),beam:parent,
		links:r.links.headStem.filter(l=>[p.outer,p.sign].includes(l.stemId)),signals:r.signals.filter(affected)})
	r.signals=r.signals.filter(t=>!affected(t))
	r.stems=r.stems.filter(s=>s.id!==p.sign)
	r.heads=r.heads.filter(q=>q.id!==p.retired)
	r.links.headStem=r.links.headStem.filter(l=>![p.outer,p.sign].includes(l.stemId))
	r.links.headStem.push({stemId:outer.id,headId:h.id,hollow:h.hollow,pos:h.pos,v:h.v,contact:'gap',hypothesis:true})
	h.stems=[outer.id]
	h.duration=null
	h.hypothesis=true
	const [x,y]=outer.headPoint
	Object.assign(outer,{heads:[h.id],headPoint:outer.freePoint,freePoint:[x,y],dir:mid.dir,hypothesis:true})
	const U=([a,b])=>a*r.frame.d[0]+b*r.frame.d[1]
	if(U([x,y])>U([parent.x2,parent.y2]))Object.assign(parent,{x2:x,y2:y})
	else Object.assign(parent,{x1:x,y1:y})
	parent.optionalRung=mid.id
	parent.hypothesis=true
	for(const [i,s] of [outer,mid].entries()){
		const e=res.graph.edges[p.arms[i]],a=res.graph.nodes[e.a],b=res.graph.nodes[e.b]
		const id=1+Math.max(...r.beams.map(t=>t.id))
		r.beams.push({id,lineIds:[],parent:parent.id,stems:[s.id],edges:[e.id],x1:a.x,y1:a.y,x2:b.x,y2:b.y,hypothesis:true})
		parent.stems.push(s.id)
		s.beams=[parent.id,id]
		s.beamCount=1
		s.alternatives=[{beamCount:2,source:'pen-beam-end'}]
		if(s===mid)s.alternatives.push({beamCount:0,source:'pen-beam-end'})
		r.heads.find(q=>q.id===s.heads[0]).duration=null
		r.links.beamStem.push({beamId:parent.id,stemId:s.id,contact:s===mid?'gap':'joint',hypothesis:true},
			{beamId:id,stemId:s.id,contact:s===mid?'row':'joint',hypothesis:true})
		r.signals.push({kind:'grindă-ambiguă',source:'pen-beam-end',stems:[s.id],heads:s.heads,proof:p,child:id,hypothesis:true})
	}
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-beam-end-history',stems:[outer.id],heads:[h.id],before,proof:p,hypothesis:true})
}
module.exports.apply=apply
