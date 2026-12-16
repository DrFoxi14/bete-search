'use strict'
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const project=([a,b])=>p=>p.x*a+p.y*b
const affected=(t,s,h)=>t.stems?.includes(s)||t.heads?.includes(h)||t.near?.includes(s)
function hooks(ctx,im,review){
	const {r,g,isolated,rows}=ctx,{ink,incident,valid}=evidence(ctx,im)
	const U=project(r.frame.d),V=project(r.frame.n),out=[]
	for(const s of isolated){
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h||s.heads.length!==1||h.stems.length!==1||h.stems[0]!==s.id||s.staff!==h.staff||!s.headPoint)continue
		const staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||!Number.isInteger(2*h.pos))continue
		// In staff steps, the first space outside the staff needs no ledger.
		// Beyond the first ledger a separate supporting row must intervene.
		const steps=2*Math.abs(h.pos)-(staff.rows.length-1)
		if(steps<=2)continue
		const claims=r.signals.filter(t=>affected(t,s.id,h.id))
		if(claims.some(t=>t.kind!=='umplere-ambiguă'||t.heads?.length!==1||t.stems?.length!==1))continue
		if(r.symbols.some(t=>affected(t,s.id,h.id)||t.stem===s.id||t.head===h.id))continue
		if(r.links.accidentalHead.some(t=>t.head===h.id)||r.links.beamStem.some(t=>t.stemId===s.id))continue
		if(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id).length!==1)continue
		if(r.unexplained.some(t=>t.assignedStem===s.id))continue
		const supports=r.unexplained.filter(t=>t.ledgerHeads?.includes(h.id)||t.class==='linie-suplimentară'&&affected(t.touches,s.id,h.id))
		if(review?!supports.length:supports.length)continue
		const side=Math.sign(h.pos),row=side>0?staff.rows.at(-1):staff.rows[0]
		const D=p=>side*(V(p)-row.a-row.b*U(p))
		if(!(D(h)>0))continue
		const es=new Set(s.lineIds.flatMap(ink)),vertices=new Set([...es].flatMap(ends))
		if(!vertices.size)continue
		for(const v of vertices){
			for(const e of incident[v]){
				es.add(e)
				vertices.add(e.a+e.b-v)
			}
		}
		if([...vertices].some(v=>D(g.nodes[v])<=0)||!valid([...es]))continue
		const ids=new Set([...es].flatMap(e=>e.lineIds))
		if([...ids].some(i=>rows.has(i)))continue
		if([...r.stems,...r.barlines,...r.beams].some(t=>t!==s&&t.lineIds.some(i=>ids.has(i))))continue
		// Even an unassigned crossing between the proposed head and the
		// outer row keeps the ledger reading open in the active graph.
		const u=U(h),d=D(h)
		const possible=g.edges.some(e=>{
			if(es.has(e)||e.lineIds.some(i=>row.lineIds.includes(i)))return false
			let left=false,right=false
			for(const [x,y] of e.points){
				const p={x,y}
				if(D(p)<=0||D(p)>=d)continue
				if(U(p)<=u)left=true
				if(U(p)>=u)right=true
				if(left&&right)return true
			}
			return false
		})
		if(possible)continue
		const extra=review?review(supports,s,h,U,D):{}
		if(!extra)continue
		out.push({...extra,stem:s.id,head:h.id,staff:s.staff,position:h.pos,required:Math.floor(steps/2),
			edges:[...es].map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.edges.some(i=>p.edges.includes(i))))
}
function release(r,g,proof,source){
	const edges=g.edges.filter(e=>proof.edges.includes(e.id))
	const masses=[...new Set(edges.flatMap(e=>ends(e).flatMap(v=>g.nodes[v].masses)))]
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură')
	const known=new Set(strokes.flatMap(t=>t.edges))
	const added=[]
	let next=1+Math.max(-1,...strokes.map(t=>t.id))
	const common=points=>{
		const x=points.map(p=>p[0]),y=points.map(p=>p[1])
		return {source,box:[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)],
			staves:[proof.staff],measures:[],stemContacts:[],
			touches:{stems:[],heads:[],barlines:[],beams:[],rows:[],strokes:[],masses:[]}}
	}
	for(const e of edges)if(!known.has(e.id)){
		const t={...common(e.points),kind:'trăsătură',id:next++,edges:[e.id],lineIds:e.lineIds}
		t.touches.masses=[...new Set(ends(e).flatMap(v=>g.nodes[v].masses))]
		added.push(t)
	}
	for(const id of masses)if(!r.unexplained.some(t=>t.kind==='masă'&&t.id===id)){
		const m=g.masses.find(t=>t.id===id)
		const t={...common(m.runs.flatMap(([y,l,h])=>[[l,y],[h,y]])),kind:'masă',id,area:m.area}
		t.touches.masses=[id]
		added.push(t)
	}
	for(const t of added){
		const nodes=t.edges?ends(g.edges.find(e=>e.id===t.edges[0])):g.masses.find(m=>m.id===t.id).nodes
		const contact=edges.filter(e=>ends(e).some(v=>nodes.includes(v)))
		t.touches.strokes=[...strokes,...added].filter(q=>contact.some(e=>q.edges?.includes(e.id))).map(q=>q.id)
	}
	r.unexplained.push(...added)
	return added.map(({kind,id})=>({kind,id}))
}
function merge({r,g},proof,source='ledger-obligation'){
	const {stem,head}=proof
	const touched=t=>proof.fragments?.includes(t.id)&&t.kind==='trăsătură'||affected(t.touches,stem,head)||t.stemContacts?.some(k=>k.stem===stem)
	const site=r.stems.findIndex(s=>s.id===stem),note=r.heads.findIndex(h=>h.id===head)
	const link=r.links.headStem.findIndex(t=>t.stemId===stem&&t.headId===head)
	if(site<0||note<0||link<0)throw Error('Missing isolated pair')
	const records=r.unexplained.filter(touched),disagreements=r.disagree.filter(touched)
	const signals=r.signals.flatMap((t,i)=>affected(t,stem,head)?[{i,t}]:[])
	const before=structuredClone({site,note,link,s:r.stems[site],h:r.heads[note],hs:r.links.headStem[link],
		records,disagreements,signals})
	r.stems.splice(site,1)
	r.heads.splice(note,1)
	r.links.headStem.splice(link,1)
	for(const {i} of signals.reverse())r.signals.splice(i,1)
	for(const t of [...records,...disagreements]){
		t.touches.stems=t.touches.stems.filter(i=>i!==stem)
		t.touches.heads=t.touches.heads.filter(i=>i!==head)
		if(t.kind==='trăsătură'&&proof.fragments?.includes(t.id)){
			delete t.class
			delete t.ledgerHeads
		}
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(k=>k.stem!==stem)
	}
	r.staffSignals.push({kind:'poziție-fără-sprijin',source,staves:[proof.staff],
		proof,before,released:release(r,g,proof,source),hypothesis:true,readings:['notă cu suport lipsă sau nedetectat','simbol neidentificat'],
		note:'Poziția cere o linie suplimentară intermediară. Componenta rămâne deschisă, fără valoare muzicală atribuită.'})
}
module.exports={hooks,merge}
