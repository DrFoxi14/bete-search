'use strict'
const {openings}=require('./flat-prefix')
const {fragments}=require('./flat-order')
function pairs(ctx,im){
	const used=new Set(ctx.r.keyFragments.map(t=>t.staff))
	// Require independent corroboration from two conflict-free openings.
	const free=openings(ctx,im).filter(t=>!used.has(t.staff)&&
		t.marks.slice(0,2).every(m=>!m.stems.length&&!m.heads.length))
	return fragments(free,2)
}
module.exports={pairs}
