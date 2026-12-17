'use strict'

// Dual adjacency to the four-connected paper map. No interpolation across gaps.
function island(im,labels,region,x,y){
	const {width:w,height:h,v}=im
	if(x<0||y<0||x>=w||y>=h||!v[x+w*y]||region<0)return
	const seen=new Set([x+w*y]),boundary=[]
	for(const k of seen){
		const i=k%w,j=Math.floor(k/w)
		if(!i||!j||i===w-1||j===h-1)return
		let exposed=false
		for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
			const q=k+dx+w*dy
			if(v[q])seen.add(q)
			else if(!dx||!dy){
				if(labels[q]!==region)return
				exposed=true
			}
		}
		if(exposed)boundary.push([i,j])
	}
	if(boundary.length)return {seen,boundary}
}

function isolatedSite(input,im,atlas,h,t){
	const {relations:r,res:{graph:g}}=input
	if(h.stems.length!==1)return
	const s=r.stems.find(s=>s.id===h.stems[0])
	if(s?.heads.length!==1||s.heads[0]!==h.id)return
	const part=island(im,atlas.labels,t.region,Math.round(h.x),Math.round(h.y))
	if(!part||r.heads.some(p=>p.id!==h.id&&part.seen.has(Math.round(p.x)+im.width*Math.round(p.y))))return
	if(!s.lineIds?.length)return
	const {sampled}=require('./anchor-cycle'),{continuous}=require('./beam-sets')
	const i=(t.index-1)/2
	const rows=new Set(r.staves.find(p=>p.id===t.staff).rows.slice(i,i+2).flatMap(row=>row.lineIds))
	const shafts=g.edges.filter(e=>e.lineIds.some(id=>s.lineIds.includes(id)))
	for(const edge of shafts){
		const stroke=sampled(edge)
		if(!stroke.points.length||stroke.points.some(([x,y])=>part.seen.has(Math.round(x)+im.width*Math.round(y))))continue
		for(const row of g.edges){
			if(shafts.includes(row)||!row.lineIds.some(id=>rows.has(id)))continue
			const contact=[edge.a,edge.b].find(id=>id===row.a||id===row.b)
			if(contact===undefined||!continuous([stroke,sampled(row)],g.nodes,im))continue
			return {boundary:part.boundary,area:part.seen.size,shaft:edge.id,row:row.id,contact}
		}
	}
	const other=require('./white-neighbor').neighbor(g,im,atlas,t,shafts)
	if(other)return {boundary:part.boundary,area:part.seen.size,...other}
}
module.exports={island,isolatedSite}
