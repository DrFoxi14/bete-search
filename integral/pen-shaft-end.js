'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,ids)=>edges.get(e.id).some(i=>ids.includes(i))
	const occupied=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const loose=new Set(r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges.length===1&&
		!t.class&&t.assignedStem==null&&!occupied.has(t.edges[0])&&
		t.touches&&!t.touches.heads.length&&!t.touches.beams.length&&!t.touches.barlines.length).map(t=>t.edges[0]))
	for(const s of r.stems){
		const b=r.beams.find(t=>t.id===only(s.beams)&&t.stems.includes(s.id)&&t.stems.length>1)
		const h=r.heads.find(t=>t.id===only(s.heads)&&only(t.stems)===s.id)
		if(!b||!h||h.hypothesis||!b.lineIds?.length||!s.headPoint||!s.freePoint)continue
		if(only(r.links.headStem.filter(l=>l.headId===h.id))?.stemId!==s.id)continue
		const mass=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
		const start=only(g.nodes.filter(n=>xy(n).join()===s.headPoint.join()))
		if(!mass||!start||start.masses.length)continue
		const rows=r.staves.find(t=>t.id===s.staff).rows
		function row(pair){
			return only(rows.map((t,i)=>pair.every(k=>on(g.edges[k],t.lineIds))?i:null).filter(i=>i!==null))
		}
		const shaft=e=>on(e,s.lineIds)
		const beam=e=>on(e,b.lineIds)
		const append=mass.nodes.length>0
		let j=start.id,via=null
		if(!append){
			// A detached mass beyond a staff contact has no shaft incidence.
			if(r.links.accidentalHead.some(t=>t.head===h.id))continue
			const claims=r.signals.filter(t=>t.heads?.includes(h.id))
			if(!claims.length||claims.some(t=>t.kind!=='cap-prin-gol'||only(t.heads)!==h.id||only(t.stems)!==s.id))continue
			via=only(arms(j).filter(shaft))
			if(!via||arms(j).length!==3||row(arms(j).filter(e=>e!==via).map(e=>e.id))===undefined)continue
			j=other(via,j)
		}
		const bridge=only(arms(j).filter(beam))
		let e=only(arms(j).filter(t=>t!==via&&t!==bridge&&shaft(t)))
		if(!bridge||!e||arms(j).length!==(via?3:2))continue
		if(via&&!g.nodes[j].through.some(pair=>pair.includes(via.id)&&pair.includes(e.id)))continue
		const contact=xy(g.nodes[j]),path=via?[via,bridge]:[bridge],order=[],seen=new Set()
		let crossed=false,tip=false
		while(e&&!seen.has(e.id)){
			seen.add(e.id)
			path.push(e)
			j=other(e,j)
			const n=g.nodes[j],m=n.masses.length?g.masses[only(n.masses)]:null
			if(n.masses.length&&(!append||crossed||m!==mass))break
			const pairs=(m||n).through
			const through=only(pairs.filter(pair=>pair.includes(e.id)))
			if(through){
				const next=g.edges[through.find(k=>k!==e.id)]
				const side=only(pairs.filter(p=>p!==through))
				const i=side&&row(side)
				if(i===undefined||!shaft(next)||(!m&&arms(j).length!==4))break
				if(m){
					crossed=true
					j=only(m.nodes.filter(v=>arms(v).includes(next)))
					if(j===undefined)break
				}
				order.push(i)
				e=next
				continue
			}
			if(m)break
			const rest=arms(j).filter(t=>t!==e)
			if(xy(n).join()===s.freePoint.join())tip=true
			if(rest.length===2&&tip){
				const onward=only(rest.filter(t=>shaft(t)&&arms(other(t,j)).length>1))
				if(!onward||!rest.some(t=>arms(other(t,j)).length===1))break
				e=onward
				continue
			}
			const tail=only(rest)
			if(!tip||!tail||!loose.has(tail.id)||crossed!==append)break
			const end=g.nodes[other(tail,j)]
			if(end.masses.length)break
			if(arms(end.id).length===3){
				const pair=only(end.through)
				if(!pair||pair.includes(tail.id)||row(pair)===undefined)break
				order.push(row(pair))
			}else if(arms(end.id).length!==1)break
			if(order.length<2||![-1,1].some(d=>order.every((v,k)=>v===order[0]+k*d)))break
			path.push(tail)
			if(!path.every(t=>supported([t],g.nodes,im)))break
			// A sample for localization only. Shape and size do not decide ownership.
			const [x,y]=tail.points[Math.floor(tail.points.length/2)]
			out.push({stem:s.id,head:h.id,append,beam:b.id,contact,
				anchor:xy(n),rows:order,edges:path.map(t=>t.id),x,y})
			break
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.edges.at(-1)===p.edges.at(-1)))
}
function apply({relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),h=r.heads.find(t=>t.id===p.head)
	const link=only(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===h.id))
	if(!link||only(s.heads)!==h.id)throw Error('Missing reciprocal anchor')
	const prior=structuredClone({stem:s,head:h,link})
	const id=p.append?1+Math.max(...r.heads.map(t=>t.id)):h.id
	if(p.append){
		s.heads.push(id)
		h.duration=null
	}else{
		prior.signals=r.signals.filter(t=>t.heads?.includes(id))
		r.signals=r.signals.filter(t=>!prior.signals.includes(t))
		r.links.headStem.splice(r.links.headStem.indexOf(link),1)
	}
	const note={id,staff:s.staff,x:p.x,y:p.y,stems:[s.id],size:[0,0],hypothesis:true,
		pos:null,duration:null,alternatives:[{fill:'unresolved'}]}
	if(p.append)r.heads.push(note)
	else r.heads[r.heads.indexOf(h)]=note
	r.links.headStem.push({stemId:s.id,headId:id,contact:'branch',hypothesis:true})
	s.hypothesis=true
	s.headPoint=p.anchor
	s.freePoint=p.contact
	delete s.dir
	r.signals.push({kind:'cap-terminal',source:'pen-shaft-end',heads:[id],stems:[s.id],prior,proof:p,hypothesis:true})
}
module.exports={candidates,apply}
