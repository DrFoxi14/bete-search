'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[],next=(e,j)=>g.nodes[e.a+e.b-j.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const on=(row,e)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1],V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură')
	const free=ids=>strokes.filter(t=>t.edges.some(i=>ids.includes(i)))
	function record(st,proof,outer,inner,details){
		const items=[]
		for(const path of [outer,inner]){
			const ids=path.map(e=>e.id),parts=free(ids)
			if(!ids.every(i=>parts.some(t=>t.edges.includes(i)))||parts.some(t=>used.has(t.kind+t.id)))return
			items.push(parts.map(t=>t.id))
		}
		if(items[0].some(i=>items[1].includes(i)))return
		const ids=proof.map(e=>e.id)
		if(free(ids).some(t=>t.edges.some(i=>!ids.includes(i)))||r.symbols.some(t=>t.edges?.some(i=>ids.includes(i)))||!supported(proof,g.nodes,im))return
		const us=proof.flatMap(e=>[U(g.nodes[e.a]),U(g.nodes[e.b])])
		if(st&&r.barlines.some(b=>b.staves.includes(st.id)&&Math.min(...us)<=b.U&&b.U<=Math.max(...us)))return
		out.push({staff:st.id,edges:ids,items,...details})
	}
	for(const st of r.staves)for(const [index,row] of st.rows.entries()){
		const side=p=>Math.sign(V(p)-row.a-row.b*U(p))
		const cross=(n,e)=>n.through.some(p=>p.includes(e.id)&&p.every(i=>on(row,g.edges[i])))
		const occupied=(a,b,h)=>r.heads.some(t=>t!==h&&t.staff===st.id&&a<=U(t)&&U(t)<=b)||
			r.barlines.some(t=>t.staves.includes(st.id)&&a<=t.U&&t.U<=b)
		for(const a of g.nodes.filter(n=>n.degree===3&&!n.masses.length)){
			const pair=only(a.through)
			if(!pair)continue
			const first=only(arms(a.id).filter(e=>!pair.includes(e.id)))
			if(!first||!leaf(next(first,a)))continue
			for(const link of pair.map(k=>g.edges[k])){
				const bridge=g.edges[pair.find(k=>k!==link.id)]
				const j=next(link,a),b=next(bridge,a)
				if(j.degree!==4||b.degree!==3||!cross(b,bridge)||!(U(j)<U(a)&&U(a)<U(b)))continue
				const arm=only(arms(b.id).filter(e=>!on(row,e)))
				if(!arm)continue
				const path=[arm]
				let bend=next(arm,b)
				while(bend.degree===2&&!bend.masses.length){
					const e=only(arms(bend.id).filter(t=>!path.includes(t)))
					if(!e)break
					path.push(e)
					bend=next(e,bend)
				}
				const inner=next(first,a)
				if(leaf(bend)){
					if(!cross(j,link)||side(inner)*side(bend)!==-1||U(bend)>=U(a))continue
					const shaft=only(arms(j.id).filter(e=>leaf(next(e,j))&&side(next(e,j))===side(bend)))
					if(!shaft||!j.through.some(p=>p.includes(shaft.id)&&!p.includes(link.id)))continue
					const tip=next(shaft,j)
					const s=only(r.stems.filter(t=>t.staff===st.id&&t.freePoint?.[0]===tip.x&&t.freePoint[1]===tip.y&&on(t,shaft)))
					const h=s&&r.heads.find(q=>q.id===only(s.heads))
					if(!h||h.hollow!==false||s.beams.length||s.beamCount||side(h)!==side(inner)||only(h.stems)!==s.id||
						r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id))||occupied(Math.min(U(h),U(bend)),U(b),h))continue
					record(st,[shaft,link,first,bridge,...path],path,[first],{kind:'existing',stem:s.id,head:h.id})
				}else if(bend===j){
					const top=path.at(-1),pass=only(j.through.filter(p=>p.includes(top.id)))
					if(!pass||pass.includes(link.id))continue
					const shaft=g.edges[pass.find(k=>k!==top.id)],base=next(shaft,j),tip=next(top,j)
					if(side(inner)*side(tip)!==-1||side(inner)!==side(base)||!edges.get(shaft.id).some(i=>edges.get(top.id).includes(i)))continue
					if(!st.rows.some(t=>t!==row&&arms(base.id).some(e=>on(t,e))))continue
					const h=only(r.heads.filter(q=>q.staff===st.id&&q.hollow===false&&U(q)<U(j)&&side(q)===side(base)&&!occupied(U(q),U(b),q)))
					const s=h&&r.stems.find(t=>t.id===only(h.stems))
					if(!s||only(s.heads)!==h.id||!s.headPoint||!s.freePoint||s.beams.length||s.beamCount||
						r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
					if(![s.freePoint,s.headPoint].every(([x,y])=>U({x,y})<U(h)))continue
					record(st,[shaft,link,first,bridge,...path],path.slice(0,-1),[first],{kind:'replace',stem:s.id,head:h.id,
						line:only(edges.get(shaft.id)),tip:tip.id,base:base.id})
				}
			}
		}
		const same=(n,e,f)=>n.through.some(p=>p.includes(e.id)&&p.includes(f.id))
		const contact=(m,t)=>m.through.some(p=>p.every(i=>on(t,g.edges[i])))
		const masses=r.unexplained.filter(t=>t.kind==='masă'&&t.staves.includes(st.id)&&!used.has(t.kind+t.id)).map(t=>g.masses[t.id])
			.filter(m=>!m.holes&&!r.symbols.some(t=>t.masses?.includes(m.id))&&pixels(m).every(([x,y])=>im.v[y*im.width+x]))
		const lower=st.rows[index+1]
		if(!lower)continue
		for(const j of g.nodes.filter(n=>n.degree===4&&!n.masses.length)){
			const pair=only(j.through.filter(p=>p.every(k=>on(row,g.edges[k]))))
			if(!pair)continue
			for(const link of pair.map(k=>g.edges[k])){
				const a=next(link,j)
				if(a.degree!==4||!cross(a,link)||U(j)>=U(a))continue
				const end=only(arms(a.id).filter(e=>!on(row,e)&&leaf(next(e,a))))
				const arm=only(arms(a.id).filter(e=>!on(row,e)&&next(e,a).degree===2))
				if(!arm||!end)continue
				const bend=next(arm,a),back=only(arms(bend.id).filter(e=>e!==arm))
				if(!back||next(back,bend)!==j||side(bend)*side(next(end,a))!==-1)continue
				const shaft=only(arms(j.id).filter(e=>e!==back&&!pair.includes(e.id)))
				const fork=next(shaft,j)
				if(fork.degree!==3)continue
				const body=only(arms(fork.id).filter(e=>same(fork,shaft,e)&&e!==shaft))
				if(!body)continue
				const inner=only(arms(fork.id).filter(e=>e!==shaft&&e!==body))
				const b=next(body,fork),c=next(inner,fork)
				if(b.degree!==4||c.degree!==3)continue
				const bridge=only(arms(c.id).filter(e=>next(e,c)===b&&on(lower,e)))
				const tail=only(arms(b.id).filter(e=>e!==body&&same(b,e,body)&&leaf(next(e,b))))
				if(!bridge||!tail||!b.through.some(p=>p.includes(bridge.id)&&p.every(k=>on(lower,g.edges[k]))))continue
				const line=only(edges.get(body.id).filter(k=>[shaft,tail].every(e=>edges.get(e.id).includes(k))))
				if(line==null||r.stems.some(s=>s.lineIds.includes(line)))continue
				const after=st.rows[index+2]
				const m=after&&only(masses.filter(t=>contact(t,after)&&U(t)<U(b)&&!occupied(U(t),U(a))))
				if(!m)continue
				record(st,[link,arm,end,back,shaft,body,inner,bridge,tail],[arm,end],[inner],
					{kind:'new',mass:m.id,tip:j.id,base:next(tail,b).id,line})
			}
		}
		for(const j of g.nodes.filter(n=>n.degree===5&&!n.masses.length)){
			const pair=only(j.through)
			if(!pair||arms(j.id).filter(e=>on(row,e)).length!==3)continue
			const first=only(arms(j.id).filter(e=>on(row,e)&&leaf(next(e,j))))
			const shaft=only(pair.map(i=>g.edges[i]).filter(e=>leaf(next(e,j))))
			if(!first||!shaft||first===shaft)continue
			const body=g.edges[pair.find(i=>i!==shaft.id)],base=next(shaft,j),b=next(body,j)
			if(b.degree!==3||side(base)!==side(next(first,j)))continue
			const tail=only(arms(b.id).filter(e=>e!==body&&same(b,e,body)&&next(e,b).degree===2))
			const link=only(arms(b.id).filter(e=>on(lower,e)))
			if(!tail||!link)continue
			const tip=next(tail,b),arm=only(arms(tip.id).filter(e=>e!==tail))
			const fork=next(arm,tip)
			if(fork.degree!==3)continue
			const back=only(arms(fork.id).filter(e=>e!==arm&&same(fork,arm,e)&&leaf(next(e,fork))))
			if(!back||!arms(fork.id).some(e=>on(lower,e)))continue
			const line=only(edges.get(body.id).filter(k=>[shaft,tail].every(e=>edges.get(e.id).includes(k))))
			if(line==null||r.stems.some(s=>s.lineIds.includes(line)))continue
			const left=next(link,b)
			if(left.degree!==3||U(left)>=U(b))continue
			const extra=only(arms(left.id).filter(e=>leaf(next(e,left))&&!on(lower,e)))
			const root=only(arms(left.id).filter(e=>e!==extra&&e!==link))
			if(!extra||!root||!same(left,extra,root))continue
			const anchor=next(root,left),patch=g.masses[only(anchor.masses)]
			if(!patch||!pixels(patch).every(([x,y])=>im.v[y*im.width+x]))continue
			const atTip=s=>s.freePoint&&patch.nodes.some(i=>g.nodes[i].x===s.freePoint[0]&&g.nodes[i].y===s.freePoint[1])
			const owners=r.stems.filter(s=>s.staff===st.id&&!s.beams.length&&!s.beamCount&&s.heads.length===1)
			const peer=only(owners.filter(atTip))
			const retire=only(owners.filter(s=>on(s,extra)&&on(s,root)&&s.headPoint?.[0]===anchor.x&&s.headPoint[1]===anchor.y))
			if(!peer||!retire||peer===retire||r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.some(i=>i===peer.id||i===retire.id)))continue
			const before=st.rows[index-1]
			const m=before&&only(masses.filter(t=>contact(t,before)&&U(t)>U(base)&&!occupied(U(left),U(t))))
			if(!m)continue
			record(st,[shaft,first,body,tail,arm,back,link,root,extra],[arm,back],[first],
				{kind:'shared',mass:m.id,tip:tip.id,base:base.id,line,peer:peer.id,retire:retire.id,returnEdges:[extra.id,root.id],patch:patch.id})
		}
	}
	return out.filter(p=>out.every(t=>p===t||(p.stem==null||p.stem!==t.stem)&&(p.mass==null||p.mass!==t.mass)&&!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply({res,relations:r},p){
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const g=res.graph,source='pen-flag-pair',staff=p.staff,shared={source,hypothesis:true}
	const flags=(s,h,items)=>{
		const priorDuration=h.duration
		h.duration=null
		for(const [i,ids] of items.entries())r.signals.push({...shared,kind:'steag-ambiguu',heads:[h.id],stems:[s.id],
			flags:i+1,items:ids.map(id=>({kind:'trăsătură',id})),priorDuration,proof:p,
			readings:items.length===1?['fără steag','1 steag']:['fără steag','1 steag','2 steaguri']})
	}
	const id=p.stem??next(r.stems),head=p.head??next(r.heads)
	const prior=p.retire??(p.kind==='replace'?p.stem:null)
	if(prior!=null){
		const old=r.stems.find(s=>s.id===prior),oldHead=r.heads.find(h=>h.id===old.heads[0])
		const affected=t=>t.stems?.includes(prior)||t.heads?.includes(oldHead.id)
		const before=structuredClone({stem:old,head:oldHead,links:r.links.headStem.filter(l=>l.stemId===prior),signals:r.signals.filter(affected)})
		r.stems=r.stems.filter(s=>s.id!==prior)
		r.links.headStem=r.links.headStem.filter(l=>l.stemId!==prior)
		r.signals=r.signals.filter(t=>!affected(t))
		if(p.retire!=null){
			r.heads=r.heads.filter(h=>h.id!==oldHead.id)
			const peer=r.stems.find(t=>t.id===p.peer),h=r.heads.find(q=>q.id===peer.heads[0])
			const stroke=next(r.unexplained)
			r.unexplained.push({id:stroke,kind:'trăsătură',edges:p.returnEdges,lineIds:old.lineIds,staves:[staff],source})
			flags(peer,h,[[stroke]])
		}
		r.signals.push({...shared,kind:'atribuire-ambiguă',heads:[head],stems:[id],before,proof:p})
	}
	if(p.mass!=null){
		const m=g.masses[p.mass]
		r.heads.push({...shared,id:head,mass:m.id,x:m.x,y:m.y,staff,stems:[id],size:[0,0],hollow:false,pos:null,duration:null,alternatives:[]})
		r.signals.push({...shared,kind:'ancoră-ambiguă',heads:[head],stems:[id],proof:p})
	}
	if(p.kind!=='existing'){
		const base=g.nodes[p.base],tip=g.nodes[p.tip]
		r.stems.push({...shared,id,staff,heads:[head],lineId:p.line,lineIds:[p.line],beams:[],beamCount:0,alternatives:[],
			x1:tip.x,y1:tip.y,x2:base.x,y2:base.y,headPoint:[base.x,base.y],freePoint:[tip.x,tip.y]})
		r.links.headStem.push({stemId:id,headId:head,contact:'gap',hypothesis:true})
	}
	flags(r.stems.find(s=>s.id===id),r.heads.find(h=>h.id===head),p.items)
}
module.exports.apply=apply
