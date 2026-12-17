'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function forks(input,im,slots){
	const {res,relations:r}=input,g=res.graph
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.assignedStem==null&&t.touches&&
		['heads','stems','beams','barlines','masses'].every(k=>!t.touches[k].length))
	const U=v=>g.nodes[v].x*r.frame.d[0]+g.nodes[v].y*r.frame.d[1]
	const out=[]
	let graph
	for(const {staff,bars} of slots){
		const strokes=free.filter(t=>t.measures?.some(s=>s.staff===staff&&s.bars.join()===bars.join()&&!s.crosses?.length))
		if(!strokes.length)continue
		const ids=new Set(strokes.flatMap(t=>t.edges))
		const rows=r.staves.find(s=>s.id===staff).rows
		graph??=primitives(res)
		const {at,edges}=graph
		const incident=v=>at.get(v)||[]
		const inRow=(e,i)=>edges.get(e.id).some(id=>rows[i].lineIds.includes(id))
		const row=(v,exclude=[])=>only(rows.flatMap((_,i)=>incident(v).filter(e=>!exclude.includes(e)&&inRow(e,i)).length===2?[i]:[]))
		const tip=(e,v)=>incident(other(e,v)).length===1
		const available=e=>ids.has(e.id)
		const shafts=[],rests=[]
		for(const v of new Set(strokes.flatMap(t=>t.edges.flatMap(i=>[g.edges[i].a,g.edges[i].b])))){
			const branches=incident(v)
			if(branches.length!==3||g.nodes[v].masses.length)continue
			for(const first of branches.filter(available)){
				const arms=branches.filter(e=>e!==first)
				const path=[first],contacts=[],seen=new Set([v])
				let w=other(first,v)
				while(!seen.has(w)&&incident(w).length===4){
					seen.add(w)
					const next=only(incident(w).filter(e=>e!==path.at(-1)&&available(e)))
					if(!next)break
					const i=row(w,[path.at(-1),next])
					if(i===undefined)break
					contacts.push({node:w,row:i})
					path.push(next)
					w=other(next,w)
				}
				if(!contacts.length||incident(w).length!==1)continue
				const starts=row(v,[first])
				if(starts!==undefined)contacts.unshift({node:v,row:starts})
				const direction=contacts[1]?.row-contacts[0].row
				if(Math.abs(direction)!==1||contacts.some((t,k)=>t.row!==contacts[0].row+k*direction))continue
				const witnesses=[]
				for(const e of arms){
					const x=other(e,v)
					if(starts!==undefined){
						const loop=only([...new Set(incident(x).filter(t=>t.a===t.b&&available(t)))])
						if(loop&&incident(x).length===4&&inRow(e,starts))witnesses.push([e,loop])
					}else{
						const spur=arms.find(t=>t!==e)
						if(available(e)&&available(spur)&&tip(spur,v)&&row(x,[e])===contacts[0].row-direction)witnesses.push([e,spur])
					}
				}
				const proof=only(witnesses)
				if(!proof||!supported([...proof,...path],g.nodes,im))continue
				const pts=proof[0].points
				shafts.push({root:v,end:w,contacts,head:pts[Math.floor(pts.length/2)],rim:proof.map(e=>e.id),shaft:path.map(e=>e.id)})
			}
			// A fork between two row contacts, with a second branch at
			// the next contact. Keep both terminals and the returning arm.
			const spur=only(branches.filter(e=>available(e)&&tip(e,v)))
			if(!spur)continue
			for(const a of branches.filter(e=>available(e)&&e!==spur)){
				const b=branches.find(e=>e!==spur&&e!==a)
				if(!available(b))continue
				const x=other(a,v),y=other(b,v)
				if(incident(x).length!==4||incident(y).length!==5)continue
				const top=only(incident(x).filter(e=>available(e)&&tip(e,x)))
				const bottom=only(incident(y).filter(e=>available(e)&&tip(e,y)))
				const back=only(incident(y).filter(e=>available(e)&&e!==b&&e!==bottom))
				if(!top||!bottom||!back)continue
				const z=other(back,y),i=row(x,[a,top]),j=row(y,[b,bottom,back]),k=row(z,[back])
				if(j!==i+1||k!==j+1||i===undefined||j===undefined||k===undefined)continue
				const path=[top,a,spur,b,bottom,back]
				if(!supported(path,g.nodes,im))continue
				rests.push({root:v,edges:path.map(e=>e.id),nodes:[x,y,z,v,other(spur,v),other(top,x),other(bottom,y)]})
			}
		}
		const pairs=[]
		shafts.sort((a,b)=>U(a.root)-U(b.root))
		for(const [i,a] of shafts.entries())for(const b of shafts.slice(i+1)){
			if(U(a.root)>=U(b.root)||a.shaft.some(id=>b.shaft.includes(id)))continue
			const cross=[]
			for(const t of a.contacts){
				const q=b.contacts.find(s=>s.row===t.row)
				if(!q||U(t.node)>=U(q.node))continue
				const e=only(incident(t.node).filter(e=>other(e,t.node)===q.node&&inRow(e,t.row)))
				if(e)cross.push(e)
			}
			if(cross.length<2||!supported([...cross,...a.shaft.concat(b.shaft).map(i=>g.edges[i])],g.nodes,im))continue
			pairs.push({notes:[a,b],rows:cross.map(e=>e.id)})
		}
		if(rests.length||pairs.length)out.push({staff,bars,rests,pairs})
	}
	return out
}
module.exports={forks}
