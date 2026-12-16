'use strict'
const {associate}=require('./accidental-order')
const {headers}=require('./header-order')
function link(ctx,im,added){
	const {r}=ctx
	const signs=added.map(t=>({staff:t.staff,symbol:t.id,rim:t.edges,contacts:[]}))
	const openings=headers(ctx,im).filter(o=>o.marks.some(m=>added.some(t=>t.id===m.symbol)))
	const prefix=new Set(openings.flatMap(o=>o.marks.map(m=>m.symbol)))
	const links=associate(ctx,signs).filter(a=>!prefix.has(a.symbol)&&!r.links.accidentalHead.some(t=>t.head===a.head||t.symbol===a.symbol))
	return {links,openings}
}
module.exports={link}
