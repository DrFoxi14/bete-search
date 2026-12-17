'use strict'
const {boundaries,query}=require('./paper-chord-search')
const {pairs}=require('./page-split-cells')
function intervenes(t,U,lo,hi){
	const span=Number.isFinite(t.U)?[t.U]:[U({x:t.x1,y:t.y1}),U({x:t.x2,y:t.y2})]
	return !span.every(Number.isFinite)||Math.min(...span)<=hi&&Math.max(...span)>=lo
}
function supports(g,r){
	const at=new Map(),out=new Map()
	for(const h of r.heads){
		const y=Math.round(h.y)
		if(!at.has(y))at.set(y,[])
		at.get(y).push(h)
	}
	for(const m of g.masses){
		const heads=new Set()
		for(const [y,x,z] of m.runs)for(const h of at.get(y)||[])if(x<=Math.round(h.x)&&Math.round(h.x)<=z)heads.add(h)
		if(heads.size!==1)continue
		const [h]=heads
		if(h.stems.length!==1||!r.stems.some(s=>s.id===h.stems[0]&&s.staff===h.staff&&s.heads.includes(h.id)))continue
		out.set(h.id,out.has(h.id)?null:m)
	}
	return out
}
function search({relations:r,res:{graph:g}},encoded,w,im){
	const cells=boundaries(r,encoded,w),linked=pairs(g,cells)
	const base=query(r,cells,w).queries
	const extra=[],masses=supports(g,r)
	const {d,n}=r.frame
	const along=p=>p.x*d[0]+p.y*d[1],level=p=>p.x*n[0]+p.y*n[1]
	for(const st of r.staves){
		const hs=r.heads.filter(h=>h.staff===st.id).sort((a,b)=>along(a)-along(b))
		const rows=st.rows
		if(rows.length<2)continue
		const bars=r.barlines.filter(t=>t.staves.includes(st.id))
		for(const c of [...cells,...linked]){
			const first=hs.find(t=>along(t)>=c.left)
			if(!first||along(first)<=c.right||first.stems.length!==1)continue
			const stem=r.stems.find(s=>s.id===first.stems[0]&&s.staff===st.id&&s.heads.includes(first.id))
			if(!stem)continue
			const faces=[c.face].flat()
			for(const h of hs.filter(t=>stem.heads.includes(t.id)&&t.stems.includes(stem.id))){
				if(along(h)<=c.right||bars.some(b=>intervenes(b,along,c.left,along(h))))continue
				if(base.some(q=>q.head===h.id&&faces.includes(q.face)))continue
				const j=rows.findIndex(t=>t.a+t.b*along(h)>=level(h))
				const k=j<0?rows.length-1:Math.max(1,j),a=rows[k-1],b=rows[k]
				const offset=p=>level(p)-a.a-a.b*along(p),gap=p=>b.a-a.a+(b.b-a.b)*along(p)
				const value=p=>gap(p)>0?offset(p)/gap(p):NaN
				let lo=Infinity,hi=-Infinity
				for(const side of c.sides){
					const i=Math.floor(side/4),v=value({x:i%w,y:Math.floor(i/w)})
					lo=Math.min(lo,v);hi=Math.max(hi,v)
				}
				const center=value(h),mass=masses.get(h.id)
				const q={head:h.id,staff:st.id,stem:stem.id,faces}
				if(lo<center&&center<hi){
					extra.push({...q,via:'joint'})
					continue
				}
				if(!mass||!Number.isFinite(center))continue
				if(im&&mass.runs.some(([y,x,z])=>im.v.subarray(y*w+x,y*w+z+1).includes(0)))continue
				let low=Infinity,high=-Infinity
				for(const [y,x,z] of mass.runs)for(const p of [{x,y},{x:z,y}]){
					const v=value(p)
					low=Math.min(low,v);high=Math.max(high,v)
				}
				if(low<hi&&lo<high)extra.push({...q,via:'ink',mass:mass.id})
			}
		}
	}
	return {base,extra,conditional:true,reconstructed:false}
}
module.exports={supports,search,intervenes}
