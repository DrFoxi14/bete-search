'use strict'
const {openings}=require('./flat-prefix')
const {rasterTips}=require('./ink-tip')
function enclosed(g,m){
	const faces=g.faces.filter(f=>f.runs.length&&f.boundary.edges.some(i=>m.edges.includes(i))&&
		f.boundary.edges.every(i=>m.edges.includes(i)||m.contacts.includes(i))&&
		f.boundary.masses.every(i=>m.masses.includes(i)))
	return {...m,faces:faces.map(f=>f.id).sort((a,b)=>a-b)}
}
function sharpPairs(ctx,im){
	const used=new Set(ctx.r.keyFragments.map(t=>t.staff))
	const starts=openings(ctx,im,rasterTips).filter(t=>!used.has(t.staff))
	return require('./sharp-order').repeated(starts.map(t=>({...t,
		marks:t.marks.slice(0,2).map(m=>enclosed(ctx.g,m))})))
}
module.exports={sharpPairs}
