'use strict'
const {crossing}=require('./core-row')
function review(input,im,prior,layers){
	const {relations:r,res:{lines}}=input
	const heads=new Map(prior.heads.map(t=>[t.head,t]))
	const apply=p=>heads.set(p.head,{head:p.head,staff:p.staff,indices:[p.index],unassigned:true})
	for(const layer of layers)for(const p of layer.proposals)apply(p)
	const ledger=new Set(r.unexplained.flatMap(t=>t.ledgerHeads||[]))
	const byId=new Map(lines.map(l=>[l.id,l])),proposals=[],samples=new Map()
	for(const h of r.heads){
		if(heads.has(h.id)||ledger.has(h.id)||h.hollow!==false||h.stems.length!==1)continue
		const stem=r.stems.find(s=>s.id===h.stems[0])
		if(!stem?.heads.includes(h.id))continue
		const st=r.staves.find(s=>s.id===h.staff)
		if(!st?.rows.length)continue
		const matches=[]
		for(const i of [0,st.rows.length-1]){
			for(const id of st.rows[i].lineIds){
				const line=byId.get(id)
				if(!line||stem.lineIds?.includes(id))continue
				if(!samples.has(id))samples.set(id,new Set(line.points.map(([x,y])=>Math.round(x)+im.width*Math.round(y))))
				const keys=samples.get(id)
				const k=Math.round(h.x)+im.width*Math.round(h.y)
				if(!keys.has(k))continue
				const path=crossing(line,[h.x,h.y],keys,im,r.frame.d)
				if(path)matches.push({head:h.id,staff:h.staff,index:2*i,paths:[path]})
			}
		}
		if(matches.length===1)proposals.push(matches[0])
	}
	for(const p of proposals)apply(p)
	const chordOrder=require('./score-chord-order').review(r,{heads:[...heads.values()]})
	return {proposals,chordOrder,conditional:true,reconstructed:false,assumptions:['correct-head-site','observed-outer-row']}
}
module.exports={review}
