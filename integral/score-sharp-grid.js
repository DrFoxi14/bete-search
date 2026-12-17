'use strict'
const {witness}=require('./sharp-branches')
const {candidates}=require('./sharp-crossings')
const {pixels}=require('./gap-mass')
const {distinct}=require('./page-cell-profile')
function owner(r,st,body,core,supports,column=false){
	const {d,n}=r.frame
	const U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	const staff=st.id,rows=st.rows
	if(!body.length||!core.length||rows.length<2)return
	let lo=Infinity,hi=-Infinity
	for(const p of body){lo=Math.min(lo,U(p));hi=Math.max(hi,U(p))}
	const hs=r.heads.filter(h=>h.staff===staff).sort((a,b)=>U(a)-U(b))
	const first=hs.find(h=>U(h)>=lo),prior=hs.filter(h=>U(h)<lo).at(-1)
	if(!prior||!first||U(first)<=hi||first.stems.length!==1)return
	const stem=r.stems.find(s=>s.staff===staff&&s.id===first.stems[0])
	if(!stem?.heads.includes(first.id))return
	let chord=hs.filter(h=>stem.heads.includes(h.id))
	if(chord.length!==stem.heads.length||chord.some(h=>h.stems.length!==1||h.stems[0]!==stem.id))return
	if(column){
		// Different stems may occupy one reading position. Require a common
		// intersection, not just a chain of overlapping head projections.
		let left=-Infinity,right=Infinity,extent=-Infinity
		chord=[]
		for(const h of hs.slice(hs.indexOf(first))){
			const m=supports?.get(h.id)
			if(!m){
				if(U(h)<=extent)return
				break
			}
			let l=Infinity,u=-Infinity
			for(const [y,x,z] of m.runs){
				const a=U({x,y}),b=U({x:z,y})
				l=Math.min(l,a,b)
				u=Math.max(u,a,b)
			}
			if(l>extent&&chord.length)break
			left=Math.max(left,l)
			right=Math.min(right,u)
			extent=Math.max(extent,u)
			if(left>=right)return
			chord.push(h)
		}
		const stems=new Set(chord.map(h=>h.stems[0]))
		if(stems.size<2)return
		for(const id of stems){
			const s=r.stems.find(t=>t.staff===staff&&t.id===id)
			if(!s||s.heads.some(i=>!chord.some(h=>h.id===i)))return
		}
	}
	const end=U(chord.at(-1))
	if(hs.some(h=>!chord.includes(h)&&lo<=U(h)&&U(h)<=end))return
	for(const b of r.barlines.filter(t=>t.staves.includes(staff))){
		const span=Number.isFinite(b.U)?[b.U]:[U({x:b.x1,y:b.y1}),U({x:b.x2,y:b.y2})]
		if(!span.every(Number.isFinite)||Math.min(...span)<=end&&Math.max(...span)>=lo)return
	}
	const through=new Map()
	const inside=chord.filter(h=>{
		const j=rows.findIndex(t=>t.a+t.b*U(h)>=V(h))
		const k=j<0?rows.length-1:Math.max(1,j)
		const a=rows[k-1],b=rows[k]
		const offset=p=>V(p)-a.a-a.b*U(p)
		const space=p=>b.a-a.a+(b.b-a.b)*U(p)
		if(space(h)<=0||core.some(p=>space(p)<=0))return false
		const signs=core.map(p=>offset(p)*space(h)-offset(h)*space(p))
		if(signs.some(v=>v<0)&&signs.some(v=>v>0))return true
		const mass=supports?.get(h.id)
		if(!mass)return false
		let lo=Infinity,hi=-Infinity
		for(const p of core){
			const v=offset(p,a)/space(p)
			lo=Math.min(lo,v)
			hi=Math.max(hi,v)
		}
		for(const [y,x,z] of mass.runs)for(let i=x;i<=z;i++){
			const p={x:i,y}
			if(space(p)<=0)continue
			const v=offset(p,a)/space(p)
			if(lo<v&&v<hi){
				through.set(h.id,mass.id)
				return true
			}
		}
		return false
	})
	if(inside.length===1&&!r.links.accidentalHead.some(q=>q.head===inside[0].id))
		return {head:inside[0].id,staff,stem:inside[0].stems[0],prior:prior.id,...(column?{column:chord.map(h=>h.id)}:{}),...(through.has(inside[0].id)?{headInk:through.get(inside[0].id)}:{})}
}
function review(input,im){
	const {relations:r,res:{graph:g}}=input,existing=[],open=[]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	for(const s of r.symbols){
		if(!['diez','becar','becar-sau-diez','alterație-nedeterminată'].includes(s.kind))continue
		const link=r.links.accidentalHead.find(t=>t.symbol===s.id)
		if(link){
			if(['becar-sau-diez','alterație-nedeterminată'].includes(s.kind)){
				const proof=witness(input,s,im)
				if(proof)existing.push({symbol:s.id,head:link.head,staff:s.staff,kind:'diez',proof})
			}
			continue
		}
		if(s.kind==='alterație-nedeterminată'||r.keyFragments?.some(k=>k.members.some(t=>t.symbol===s.id)))continue
		const st=r.staves.find(t=>t.id===s.staff)
		if(!st)continue
		const es=s.edges.map(i=>g.edges[i])
		const pts=[...es.flatMap(e=>e.points),...(s.masses||[]).flatMap(i=>pixels(g.masses[i]))]
		if(!pts.every(ink))continue
		const core=[...new Set(es.flatMap(e=>[e.a,e.b]))].map(i=>g.nodes[i]).filter(t=>t.kind!=='end')
		const linkTo=owner(r,st,pts.map(([x,y])=>({x,y})),core)
		if(linkTo)open.push({...linkTo,symbol:s.id,kind:s.kind})
	}
	for(const q of candidates(input,im)){
		const paired=q.rank.every(Boolean)&&new Set(q.groups).size>1
		const roots=q.bounds.map(b=>b.map(i=>q.groups[q.tips.indexOf(i)]))
		const fork=distinct(roots)&&q.bounds.some(b=>distinct([...q.bounds,b]))
		if(!paired&&!fork)continue
		const tips=q.tips.map(i=>g.nodes[i])
		const owners=r.staves.map(st=>owner(r,st,tips,tips)).filter(Boolean)
		if(owners.length!==1)continue
		open.push({...owners[0],...q,kind:'diez'})
	}
	const claims=existing.slice()
	for(const q of open){
		const peers=open.filter(t=>t.head===q.head)
		if(peers[0]!==q)continue
		if(peers.length>1){
			if(peers.some(t=>!t.edges)||!q.edges.some(i=>peers.every(t=>t.edges.includes(i))))continue
		}
		if(q.edges){
			const edges=[...new Set(peers.flatMap(t=>t.edges))]
			const masses=[...new Set(peers.flatMap(t=>t.masses))]
			if(open.some(t=>t.head!==q.head&&(t.edges?.some(i=>edges.includes(i))||t.masses?.some(i=>masses.includes(i)))))continue
			claims.push({...q,edges,masses,faces:peers.map(t=>t.face)})
		}else claims.push(q)
	}
	return {claims,conditional:true,reconstructed:false}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	let next=1+Math.max(-1,...symbols.map(t=>t.id))
	for(const q of trial.claims){
		const {head,staff,kind,edges,masses}=q,source='sharp-grid'
		const symbol=q.symbol??next++
		const old=accidentalHead.find(t=>t.head===head)
		if(!r.heads.some(h=>h.staff===staff&&h.id===head)||old&&old.symbol!==symbol||
			accidentalHead.some(t=>t.symbol===symbol&&t.head!==head))throw Error('Stale sign owner')
		if(q.symbol===undefined){
			if(symbols.some(s=>s.edges?.some(i=>edges.includes(i))||s.masses?.some(i=>masses.includes(i))))throw Error('Occupied sign')
			symbols.push({id:symbol,staff,kind,source,edges,masses,strokes:[],hypothesis:true,sharedInk:true,gridProof:q})
		}else{
			const i=symbols.findIndex(s=>s.id===symbol&&s.staff===staff)
			if(i<0||symbols[i].gridProof)throw Error('Stale grid')
			symbols[i]={...symbols[i],kind,hypothesis:true,gridProof:q}
		}
		if(!old)accidentalHead.push({symbol,head,staff,source,contact:'grid',hypothesis:true,proof:q})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={review,project,owner}
