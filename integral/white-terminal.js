'use strict'
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')

// Search only the ink inside the observed staff space. The head site and
// the terminal must communicate without visiting another head or staff row.
function pathToTip(input,im,h,t,tip){
	const r=input.relations,{d,n}=r.frame,w=im.width
	const rows=r.staves.find(s=>s.id===t.staff).rows
	const i=(t.index-1)/2,a=rows[i],b=rows[i+1]
	const key=p=>Math.round(p.x)+w*Math.round(p.y)
	const from=key(h),to=key(tip)
	const blocked=new Set(r.heads.filter(p=>p.id!==h.id).map(key))
	const inside=k=>{
		if(!im.v[k]||blocked.has(k))return false
		const x=k%w,y=Math.floor(k/w),u=x*d[0]+y*d[1],v=x*n[0]+y*n[1]
		return a.a+a.b*u<v&&v<b.a+b.b*u
	}
	if(!inside(from)||!inside(to))return
	const parents=new Map([[from,null]])
	for(const k of parents.keys()){
		if(k===to){
			const path=[]
			for(let j=k;j!==null;j=parents.get(j))path.push([j%w,Math.floor(j/w)])
			return path.reverse()
		}
		for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){
			if(k%w+x<0||k%w+x>=w)continue
			const next=k+x+w*y
			if(!parents.has(next)&&inside(next))parents.set(next,k)
		}
	}
}
function terminal(input,im,h,t){
	const {relations:r,res:{graph:g}}=input
	const rowIds=new Set(t.cuts.map(p=>p.line))
	for(const s of r.stems){
		if(!h.stems.includes(s.id)||!s.heads.includes(h.id)||!s.lineIds?.length)continue
		const edges=g.edges.filter(e=>e.lineIds.some(id=>s.lineIds.includes(id)))
		const endpoints=new Set(edges.flatMap(e=>[e.a,e.b]))
		const joins=new Set(g.edges.filter(e=>!edges.includes(e)&&e.lineIds.some(id=>rowIds.has(id))).flatMap(e=>[e.a,e.b]))
		for(const id of endpoints){
			const tip=g.nodes[id]
			if(tip.kind!=='end'||tip.degree!==1)continue
			const path=pathToTip(input,im,h,t,tip)
			if(!path)continue
			const routes=new Map([[id,[]]])
			for(const [node,route] of routes){
				if(route.length&&joins.has(node)){
					const strokes=route.map(j=>sampled(g.edges[j]))
					if(continuous([...strokes,{a:id,b:id,points:path}],g.nodes,im)){
						return {stem:s.id,tip:id,contact:node,route,path}
					}
				}
				for(const e of edges){
					if(e.a!==node&&e.b!==node)continue
					const next=e.a===node?e.b:e.a
					if(routes.has(next))continue
					if(!sampled(e).points.every(([x,y])=>im.v[Math.round(x)+im.width*Math.round(y)]))continue
					routes.set(next,[...route,e.id])
				}
			}
		}
	}
}
module.exports={terminal,pathToTip}
