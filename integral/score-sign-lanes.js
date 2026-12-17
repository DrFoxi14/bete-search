'use strict'
const {pixels}=require('./gap-mass')
const kinds=new Set(['becar','diez','becar-sau-diez','bemol'])
// A repeated prefix bounds a search for the first chord. It does not
// prove that the key signature ends here. Keep this reading conditional.
function prefix(r,graph,im,staff,lo){
	const fragments=r.keyFragments||[]
	const index=id=>r.staves.findIndex(t=>t.id===id)
	const k=index(staff)
	for(const f of fragments)for(const peer of f.peers||[]){
		const g=fragments.find(t=>t.staff===peer&&t.peers?.includes(f.staff))
		if(!g||!f.members.length||f.members.length!==g.members.length)continue
		const a=index(f.staff),b=index(peer)
		if(a<0||b<=a||k<a||k>b)continue
		if(![f,g].every(t=>t.members.every(m=>{
			const sign=r.symbols.find(s=>s.id===m.symbol&&s.staff===t.staff)
			return sign?.kind==='diez'&&m.rim?.length&&!r.links.accidentalHead.some(u=>u.symbol===m.symbol)&&
				m.rim.every(i=>sign.edges.includes(i)&&graph.edges[i].points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]))
		})))continue
		if(!f.members.every((m,i)=>{
			const n=g.members[i]
			return m.left<=n.right&&n.left<=m.right&&m.right<lo&&n.right<lo
		}))continue
		if(fragments.some(t=>a<=index(t.staff)&&index(t.staff)<=b&&t.members.some(m=>!(m.right<lo))))continue
		return {staves:[f.staff,peer],members:[f,g].map(t=>t.members.map(m=>m.symbol))}
	}
}
function candidates({relations:r,res:{graph:g}},im){
	const {d,n}=r.frame
	const U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	const offset=(p,row)=>V(p)-row.a-row.b*U(p)
	const lane=(p,st)=>offset(p,st.rows[0])<0?-1:offset(p,st.rows.at(-1))>0?1:0
	const out=[]
	for(const s of r.symbols){
		if(!kinds.has(s.kind)||!s.edges?.length||r.links.accidentalHead.some(t=>t.symbol===s.id))continue
		if(r.keyFragments?.some(f=>f.members.some(t=>t.symbol===s.id)))continue
		const es=s.edges.map(i=>g.edges[i]),pts=es.flatMap(e=>e.points).concat((s.masses||[]).flatMap(i=>pixels(g.masses[i])))
		if(!pts.length||!pts.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]))continue
		const core=[...new Set(es.flatMap(e=>[e.a,e.b]))].map(i=>g.nodes[i]).filter(t=>t.kind!=='end')
		if(!core.length)continue
		let lo=Infinity,hi=-Infinity
		for(const [x,y] of pts){const u=U({x,y});lo=Math.min(lo,u);hi=Math.max(hi,u)}
		const origin=r.staves.find(t=>t.id===s.staff)
		if(!origin?.rows.length)continue
		const options=[]
		for(const st of r.staves){
			if(st.rows.length<2)continue
			if(st!==origin){
				const side=lane(core[0],origin)
				if(!side||core.some(p=>lane(p,origin)!==side||lane(p,st)!==-side))continue
				const between=(p,t)=>t.rows.some(row=>{
					const v=offset(p,row)
					return (v-offset(p,origin.rows[0]))*(v-offset(p,st.rows[0]))<=0
				})
				if(r.staves.some(t=>t!==origin&&t!==st&&core.some(p=>between(p,t))))continue
			}
			const staff=st.id
			const hs=r.heads.filter(h=>h.staff===staff).sort((a,b)=>U(a)-U(b))
			const first=hs.find(h=>U(h)>hi)
			if(first?.stems.length!==1)continue
			const stem=r.stems.find(t=>t.id===first.stems[0]&&t.staff===staff)
			if(!stem?.heads.includes(first.id))continue
			const chord=hs.filter(h=>stem.heads.includes(h.id))
			if(chord.length!==stem.heads.length||chord.some(h=>h.stems.length!==1||h.stems[0]!==stem.id||U(h)<=hi))continue
			const end=U(chord.at(-1))
			const prior=hs.filter(h=>U(h)<lo).at(-1)
			const bars=r.barlines.filter(t=>t.staves.includes(staff)).map(t=>{
				const span=Number.isFinite(t.U)?[t.U]:[U({x:t.x1,y:t.y1}),U({x:t.x2,y:t.y2})]
				return [Math.min(...span),Math.max(...span)]
			})
			if(bars.some(([a,b])=>!Number.isFinite(a+b)||a<=end&&b>=lo))continue
			const before=bars.filter(([,b])=>b<lo)
			const opening=!prior&&!before.some(([,b])=>before.some(([a])=>b<a))
			const header=opening&&st===origin&&prefix(r,g,im,staff,lo)
			if(opening&&(!header||hs[0]!==first))continue
			function crosses(h){
				const j=st.rows.findIndex(t=>offset(h,t)<=0),k=j<0?st.rows.length-1:Math.max(1,j)
				const a=st.rows[k-1],b=st.rows[k],space=p=>offset(p,a)-offset(p,b)
				const sides=core.map(p=>offset(p,a)*space(h)-offset(h,a)*space(p))
				return sides.some(v=>v<0)&&sides.some(v=>v>0)
			}
			const slice=hs.filter(h=>lo<=U(h)&&U(h)<=end)
			if([...slice,...core].some(p=>st.rows.some((row,j)=>j&&offset(p,row)>=offset(p,st.rows[j-1]))))continue
			const matches=slice.filter(crosses)
			if(matches.length!==1||!chord.includes(matches[0]))continue
			const [h]=matches
			if(st!==origin&&lane(h,st)!==lane(core[0],st))continue
			options.push({symbol:s.id,origin:s.staff,staff,head:h.id,stem:stem.id,prior:prior?.id??null,
				...(header?{header}:{}),before,core:core.map(t=>t.id),slice:slice.map(t=>t.id)})
		}
		if(options.length===1)out.push(options[0])
	}
	return out.filter(q=>!r.links.accidentalHead.some(t=>t.head===q.head)&&!out.some(t=>t!==q&&t.head===q.head))
}

function review(input,im){
	return {claims:candidates(input,im),conditional:true,reconstructed:false}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	for(const q of trial.claims){
		const {symbol,head,staff,origin,stem}=q
		const i=symbols.findIndex(t=>t.id===symbol&&t.staff===origin)
		if(i<0||!kinds.has(symbols[i].kind)||accidentalHead.some(t=>t.head===head||t.symbol===symbol)||
			!r.heads.some(t=>t.staff===staff&&t.id===head&&t.stems.length===1&&t.stems[0]===stem)||
			!r.stems.some(t=>t.staff===staff&&t.id===stem&&t.heads.includes(head))||
			r.keyFragments?.some(k=>k.members.some(t=>t.symbol===symbol)))throw Error('Stale sign lane')
		if(origin!==staff)symbols[i]={...symbols[i],staff,hypothesis:true,signLane:q}
		accidentalHead.push({head,symbol,staff,contact:'lane',source:'sign-lanes',hypothesis:true,proof:q})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={candidates,review,project}
