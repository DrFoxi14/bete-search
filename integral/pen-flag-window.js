'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const dot=([a,b],[x,y])=>a*x+b*y
	const U=p=>dot(r.frame.d,p),V=p=>dot(r.frame.n,p)
	const xy=j=>[g.nodes[j].x,g.nodes[j].y]
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.assignedStem==null&&
		(!t.class||t.class==='candidat-tijă')&&!t.edges.some(i=>used.has(i))&&t.touches&&
		!['heads','beams','barlines'].some(k=>t.touches[k]?.length))
	const claims=t=>r.signals.filter(q=>q.items?.some(i=>i.kind===t.kind&&i.id===t.id))
	for(const t of strokes){
		if(t.edges.length!==3)continue
		const shaft=t.edges.map(i=>g.edges[i]),staff=r.staves.find(s=>s.id===only(t.staves))
		if(!staff)continue
		for(const mid of shaft)for(const a of [mid.a,mid.b]){
			const b=end(mid,a)
			const first=only(arms(a).filter(e=>e!==mid&&shaft.includes(e)))
			const last=only(arms(b).filter(e=>e!==mid&&shaft.includes(e)))
			if(!first||!last||first===last)continue
			const base=end(first,a),tip=end(last,b)
			if(!g.nodes[a].through.some(p=>p.includes(first.id)&&p.includes(mid.id))||
				!g.nodes[b].through.some(p=>p.includes(last.id)&&p.includes(mid.id)))continue
			const rails=arms(a).filter(e=>!shaft.includes(e))
			if(rails.length!==2)continue
			const row=only(staff.rows.filter(q=>rails.every(e=>on(e,q))))
			if(!row)continue
			const i=staff.rows.indexOf(row),anchor=staff.rows[i-1],prev=staff.rows[i-2]
			if(!anchor||!prev||!g.nodes[base].through.some(pair=>pair.every(k=>on(g.edges[k],anchor))))continue
			const rail=only(rails.filter(e=>U(xy(end(e,a)))>U(xy(a))))
			if(!rail)continue
			const v=end(rail,a),flag=only(arms(b).filter(e=>end(e,b)===v))
			if(!flag||used.has(flag.id)||!separates([mid,rail,flag],g,im))continue
			const opposite=only(claims(t))
			const old=opposite?.kind==='steag-ambiguu'&&r.stems.find(s=>s.id===only(opposite.stems))
			if(claims(t).length&&(!old||old.beams.length||!on(flag,old)||old.heads.length!==1||
				!r.heads.some(h=>h.id===old.heads[0]&&only(h.stems)===old.id)))continue
			if(old&&(r.links.accidentalHead.some(q=>q.head===old.heads[0])||
				r.signals.some(q=>q!==opposite&&(q.stems?.includes(old.id)||q.heads?.includes(old.heads[0]))&&q.kind!=='cap-lipit')||
				r.unexplained.some(q=>q!==t&&(q.touches?.stems?.includes(old.id)||q.touches?.heads?.includes(old.heads[0])))))continue
			const mark=only(strokes.filter(q=>q.edges.includes(flag.id)&&!claims(q).length))
			if(!!old===!!mark)continue
			const lo=U(xy(base)),hi=U(xy(v))
			if(r.barlines.some(q=>q.staves.includes(staff.id)&&lo<=q.U&&q.U<=hi))continue
			const heads=[]
			for(const h of strokes){
				if(h.touches.stems?.length||h===mark||h===t||only(h.staves)!==staff.id||claims(h).length)continue
				if(!h.touches.rows?.every(([s,k])=>s===staff.id&&k<i-1)||!h.touches.rows?.some(([s,k])=>s===staff.id&&k===i-2))continue
				const ink=h.edges.flatMap(k=>g.edges[k].points)
				if(!ink.length||!ink.every(p=>V(p)<anchor.a+anchor.b*U(p)))continue
				if(!ink.some(p=>lo<U(p)&&U(p)<hi))continue
				if(r.heads.some(q=>q.staff===staff.id&&q.id!==old?.heads?.[0]&&lo<U([q.x,q.y])&&U([q.x,q.y])<hi))continue
				heads.push(h)
			}
			const head=only(heads)
			if(!head)continue
			const proof=[...new Set([...shaft,...rails,flag,...head.edges.map(k=>g.edges[k]),...(mark?.edges||[]).map(k=>g.edges[k])])]
			if(!proof.every(e=>supported([e],g.nodes,im)))continue
			const ink=head.edges.flatMap(i=>g.edges[i].points)
			out.push({staff:staff.id,base,tip,head:head.id,point:ink[Math.floor(ink.length/2)],shaft:t.id,
				lineIds:edges.get(mid.id),old:old?.id??null,flag:flag.id,mark:mark?.id??null,edges:proof.map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.edges.some(i=>q.edges.includes(i)))))
}
function apply({res,relations:r},p){
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const shared={hypothesis:true,staff:p.staff,source:'pen-flag-window'}
	const id=next(r.stems),head=next(r.heads),a=res.graph.nodes[p.tip],b=res.graph.nodes[p.base]
	const stroke=k=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===k)
	const shaft=stroke(p.shaft),body=stroke(p.head)
	const prior=structuredClone({shaft,body})
	let mark=p.mark
	if(p.old!==null){
		const stem=r.stems.find(t=>t.id===p.old),h=r.heads.find(t=>t.id===stem.heads[0])
		const signals=r.signals.filter(t=>t.stems?.includes(stem.id)||t.heads?.includes(h.id))
		const links=r.links.headStem.filter(t=>t.stemId===stem.id||t.headId===h.id)
		Object.assign(prior,structuredClone({stem,head:h,signals,links}))
		r.stems=r.stems.filter(t=>t!==stem)
		r.heads=r.heads.filter(t=>t!==h)
		r.signals=r.signals.filter(t=>!signals.includes(t))
		r.links.headStem=r.links.headStem.filter(t=>!links.includes(t))
		shaft.touches.stems=shaft.touches.stems.filter(i=>i!==stem.id)
		if(shaft.stemContacts)shaft.stemContacts=shaft.stemContacts.filter(t=>t.stem!==stem.id)
		mark=next(r.unexplained)
		r.unexplained.push({id:mark,kind:'trăsătură',edges:[p.flag],lineIds:stem.lineIds,staves:[p.staff],
			touches:{stems:[id],heads:[],barlines:[],beams:[],rows:[],strokes:[],masses:[]},hypothesis:true})
	}
	shaft.assignedStem=id
	body.touches.heads.push(head)
	r.stems.push({...shared,id,heads:[head],lineIds:p.lineIds,beams:[],beamCount:0,alternatives:[],
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:[b.x,b.y],freePoint:[a.x,a.y]})
	r.heads.push({...shared,id:head,x:p.point[0],y:p.point[1],size:[0,0],stems:[id],duration:null,pos:null,alternatives:[{fill:'unresolved'}]})
	r.links.headStem.push({stemId:id,headId:head,contact:'gap',hypothesis:true})
	r.signals.push({...shared,kind:'steag-ambiguu',heads:[head],stems:[id],flags:1,
		items:[{kind:'trăsătură',id:mark}],proof:p,prior})
}
module.exports={candidates,apply}
