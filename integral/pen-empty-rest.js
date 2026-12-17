'use strict'
const {route}=require('./ink-row-route')
const {pixels}=require('./gap-mass')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
function rests(input,im,slots){
	const {res,relations:r}=input,g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const side=(p,q)=>p.x*r.frame.n[0]+p.y*r.frame.n[1]-q.a-q.b*U(p)
	const xy=p=>[p.x,p.y]
	const free=r.unexplained.filter(t=>t.kind==='masă'&&!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length)&&!r.symbols.some(s=>s.masses?.includes(t.id)))
	const lines=new Map(res.lines.map(t=>[t.id,t]))
	let graph
	for(const {staff,bars} of slots){
		const st=r.staves.find(t=>t.id===staff)
		const j=(st.rows.length-1)/2-1,row=st.rows[j],top=st.rows[j-1],bottom=st.rows[j+1]
		if(!row||!top||!bottom)continue
		const [lo,hi]=bars.map(id=>r.barlines.find(t=>t.id===id).U)
		const inside=p=>lo<U(p)&&U(p)<hi&&side(p,row)>0&&side(p,bottom)<0
		const ports=row.lineIds.flatMap(i=>lines.get(i)?.points||[])
		const read=points=>route(im,r.frame,{lo,hi,top,bottom},points,ports)
		const claims=[]
		for(const t of free){
			const m=g.masses[t.id]
			if(m.holes||!m.lobes.length||!m.lobes.every(inside))continue
			if(t.touches.rows.some(([s,i])=>s!==staff||i!==j))continue
			const ink=pixels(m)
			if(!ink.length||!ink.every(([x,y])=>im.v[y*im.width+x]&&lo<U({x,y})&&U({x,y})<hi))continue
			const path=read(m.lobes.map(xy))
			if(path)claims.push({mass:m.id,path})
		}
		graph??=primitives(res)
		const {at,edges}=graph
		const end=(v,e)=>{
			const branches=at.get(v)
			if(branches.length!==3||g.nodes[v].masses.length)return null
			const arms=branches.filter(t=>t!==e&&at.get(other(t,v)).length===1&&inside(g.nodes[other(t,v)]))
			if(arms.length!==1)return null
			const arm=arms[0],exit=branches.find(t=>t!==arm&&t!==e)
			const tip=other(arm,v)
			if(g.nodes[tip].masses.length||side(g.nodes[tip],row)<=side(g.nodes[v],row))return null
			return {arm,exit,tip,port:other(exit,v)}
		}
		for(const e of g.edges){
			if(!inside(g.nodes[e.a])||!inside(g.nodes[e.b])||e.a===e.b)continue
			const a=end(e.a,e),b=end(e.b,e)
			if(!a||!b||a.tip===b.tip||a.port===b.port)continue
			if(!edges.get(e.id).some(i=>edges.get(a.arm.id).includes(i)&&edges.get(b.arm.id).includes(i)))continue
			if(!edges.get(a.exit.id).some(i=>edges.get(b.exit.id).includes(i)))continue
			if(![a,b].every(t=>at.get(t.port).some(f=>edges.get(f.id).some(i=>row.lineIds.includes(i)))))continue
			const chain=[a.arm,b.arm,a.exit,b.exit,e]
			if(!supported(chain,g.nodes,im))continue
			const path=read([a.tip,e.a,e.b,b.tip].map(i=>xy(g.nodes[i])))
			if(path)claims.push({edges:chain.map(f=>f.id),path})
		}
		// A single returning branch can also meet a row that was
		// fragmented into different carriers on its two sides.
		const onRow=e=>edges.get(e.id).some(i=>row.lineIds.includes(i))
		for(const v of g.nodes){
			if(!inside(v)||at.get(v.id)?.length!==3||v.masses.length)continue
			for(const arm of at.get(v.id)){
				const tip=g.nodes[other(arm,v.id)]
				if(at.get(tip.id).length!==1||!inside(tip)||side(tip,row)<=side(v,row)||tip.masses.length)continue
				const pair=at.get(v.id).filter(e=>e!==arm)
				if(pair.filter(onRow).length!==1)continue
				const exit=pair.find(onRow),link=pair.find(e=>e!==exit)
				const w=other(link,v.id)
				if(at.get(w).length!==2||!inside(g.nodes[w]))continue
				const back=at.get(w).find(e=>e!==link),port=other(back,w)
				if(!at.get(port).some(e=>e!==back&&onRow(e)))continue
				if(!edges.get(arm.id).some(i=>edges.get(link.id).includes(i)&&edges.get(back.id).includes(i)))continue
				if((U(g.nodes[other(exit,v.id)])-U(v))*(U(g.nodes[port])-U(v))>=0)continue
				const chain=[arm,link,back]
				if(!supported(chain,g.nodes,im))continue
				const path=read([tip,v,g.nodes[w]].map(xy))
				if(path)claims.push({edges:chain.map(e=>e.id),path})
			}
		}
		if(!claims.length)continue
		const repeats=[]
		const contact=(v,q)=>at.get(v).some(e=>edges.get(e.id).some(i=>q.lineIds.includes(i)))
		const lower=st.rows[j+2]
		for(const v of g.nodes){
			if(!lower||!st.rows[j+3]||!(lo<U(v)&&U(v)<hi)||at.get(v.id)?.length!==4||!contact(v.id,bottom))continue
			const arms=at.get(v.id).filter(e=>!edges.get(e.id).some(i=>bottom.lineIds.includes(i)))
			if(arms.length!==2)continue
			const line=edges.get(arms[0].id).find(i=>edges.get(arms[1].id).includes(i))
			if(line===undefined)continue
			const joints=arms.map(e=>other(e,v.id))
			const tails=joints.map(i=>at.get(i).filter(e=>!arms.includes(e)&&!edges.get(e.id).some(id=>row.lineIds.includes(id)||lower.lineIds.includes(id))&&edges.get(e.id).includes(line)&&at.get(other(e,i)).length===1))
			if(tails.some(t=>t.length!==1))continue
			const ends=tails.map(([e],k)=>g.nodes[other(e,joints[k])])
			if(!ends.every(p=>lo<U(p)&&U(p)<hi))continue
			if(!ends.some((p,k)=>contact(joints[k],row)&&side(p,row)<0&&side(p,top)>0))continue
			if(!ends.some((p,k)=>contact(joints[k],lower)&&side(p,lower)>0&&side(p,st.rows[j+3])<0))continue
			const chain=[...arms,...tails.flat()]
			if(!supported(chain,g.nodes,im))continue
			for(const q of claims.filter(t=>t.mass!==undefined))for(const t of free){
				const a=g.masses[q.mass],b=g.masses[t.id]
				if(!b.lobes.length||!b.lobes.every(p=>lo<U(p)&&U(p)<hi&&side(p,bottom)>0&&side(p,lower)<0))continue
				if(a.lobes.every(p=>b.lobes.every(q=>(U(p)-U(v))*(U(q)-U(v))<0)))repeats.push({masses:[a.id,b.id],edges:chain.map(e=>e.id)})
			}
		}
		out.push({staff,bars,row:j,claims,repeats})
	}
	return out
}
module.exports={rests}
