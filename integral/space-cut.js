'use strict'
const {bracket,single}=require('./space-ports')
// Walk the raster cells intersected by the ray from the observed site in
// staff coordinates. Half-integers are pixel boundaries. Never skip a
// crossed cell. At a corner only the diagonally entered cell has interior.
function cut(h,n,dir,im,targets){
	const w=im.width,dx=dir*n[0],dy=dir*n[1]
	if(!Number.isFinite(dx+dy+h.x+h.y)||(!dx&&!dy))return
	const sx=Math.sign(dx),sy=Math.sign(dy)
	let x=Math.round(h.x),y=Math.round(h.y)
	const paper=[],ink=[],row=[]
	while(x>=0&&y>=0&&x<w&&y<im.height){
		const k=x+y*w
		if(!im.v[k]){
			if(!ink.length||row.length)return
			paper.push([x,y])
		}else{
			if(!paper.length)ink.push([x,y])
			else row.push([x,y])
			if(targets.has(k)){
				if(!row.length)return
				return {ink,paper,row,line:targets.get(k)}
			}
		}
		const tx=sx?(x+sx/2-h.x)/dx:Infinity,ty=sy?(y+sy/2-h.y)/dy:Infinity
		if(tx<=ty)x+=sx
		if(ty<=tx)y+=sy
	}
}
function observe(input,im,prior){
	const {relations:r,res:{graph:g,lines}}=input,{d,n}=r.frame
	const sites=new Map(),owned=new Map()
	for(const h of r.heads){
		const y=Math.round(h.y)
		if(!sites.has(y))sites.set(y,[])
		sites.get(y).push(h)
	}
	for(const m of g.masses){
		const touches=new Set()
		for(const [y,x,z] of m.runs)for(const h of sites.get(y)||[]){
			if(x<=Math.round(h.x)&&Math.round(h.x)<=z)touches.add(h)
		}
		for(const h of touches)owned.set(h,touches.size===1&&!owned.has(h)?m:null)
	}
	const byId=new Map(lines.map(l=>[l.id,l])),rows=new Map()
	function samples(row){
		if(rows.has(row))return rows.get(row)
		const points=new Map()
		for(const id of row.lineIds)for(const [x,y] of byId.get(id)?.points||[]){
			const k=Math.round(x)+im.width*Math.round(y)
			if(im.v[k])points.set(k,id)
		}
		rows.set(row,points)
		return points
	}
	const out=[]
	for(const t of prior.heads){
		const h=r.heads.find(p=>p.id===t.head),m=owned.get(h)
		if(!m||h.hollow!==false||h.staff!==t.staff||t.indices.length<2)continue
		const st=r.staves.find(s=>s.id===t.staff)
		const u=h.x*d[0]+h.y*d[1],v=h.x*n[0]+h.y*n[1]
		const i=st.rows.findIndex(row=>row.a+row.b*u>v)
		if(i<1)continue
		const pair=st.rows.slice(i-1,i+1)
		const contacts=pair.flatMap((row,k)=>m.through.filter(edges=>edges.every(j=>
			g.edges[j].lineIds.some(id=>row.lineIds.includes(id)))).map(edges=>({row:i-1+k,edges})))
		const distinct=contacts.filter(t=>{
			const ports=t.edges.map(id=>{
				const e=g.edges[id]
				return [e.a,e.b].filter(i=>m.nodes.includes(i))
			})
			if(ports.length!==2||ports.some(ids=>ids.length!==1)||ports[0][0]===ports[1][0])return false
			const nodes=ports.map(([i])=>g.nodes[i])
			if(!nodes.every(p=>p.pixels.length&&p.pixels.every(([x,y])=>im.v[y*im.width+x])))return false
			t.nodes=nodes.map(p=>p.id)
			return true
		})
		if(!distinct.length)continue
		const cuts=pair.map((row,k)=>cut(h,n,k?1:-1,im,samples(row)))
		const index=2*i-1,base={head:h.id,staff:h.staff,mass:m.id,index,contacts:distinct}
		if(cuts.every(Boolean)){
			out.push({...base,cuts})
			continue
		}
		const enclosure=bracket(h,m,g,distinct,im)
		if(enclosure){
			out.push({...base,cuts:[],enclosure})
			continue
		}
		const side=contacts.length===1&&single(t,index,cuts,distinct)
		if(side)out.push({...base,cuts:[cuts[side.facing]],side})
	}
	return out
}
function review(input,im,prior,paper,core){
	const domains=new Map(prior.heads.map(t=>[t.head,t]))
	const apply=t=>domains.set(t.head,{head:t.head,staff:t.staff,indices:[t.index],unassigned:true})
	for(const t of [...paper.proposals,...core.proposals])apply(t)
	const proposals=[],conflicts=[],unresolved=[]
	for(const t of observe(input,im,prior)){
		const d=domains.get(t.head)
		if(!d.indices.includes(t.index))conflicts.push(t)
		else if(t.side)unresolved.push(t)
		else if(d.indices.length>1){proposals.push(t);apply(t)}
	}
	const chordOrder=require('./score-chord-order').review(input.relations,{heads:[...domains.values()]})
	return {conditional:true,reconstructed:false,proposals,conflicts,unresolved,chordOrder,
		assumptions:['unique-mass-owner','intact-filled-core','correct-adjacent-rows','correct-row-contact-ownership','observed-paper-or-enclosing-contacts']}
}
module.exports={cut,observe,review}
