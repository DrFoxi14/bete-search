'use strict'
const assert=require('node:assert/strict')
function duration(gt,id,unit){
	const n=gt.byId.get(id),marks=n.out.map(i=>gt.byId.get(i))
	const dots=marks.filter(t=>t.cls==='augmentationDot').length
	const flags=marks.filter(t=>t.cls.startsWith('flag')).map(t=>['flag8th','flag16th','flag32nd','flag64th'].findIndex(k=>t.cls.startsWith(k))+1)
	assert(flags.every(Boolean))
	const beams=marks.filter(t=>t.cls==='beam').length
	const level=n.cls.startsWith('rest')?{restHalf:-1,restQuarter:0,rest8th:1,rest16th:2}[n.cls]:n.cls==='noteheadHalf'?-1:Math.max(0,...flags)+beams
	const value=BigInt(unit)*(level<0?2n:1n)*((2n<<BigInt(dots))-1n)
	const divisor=1n<<BigInt(dots+Math.max(0,level))
	assert.equal(value%divisor,0n)
	return value/divisor
}
module.exports={duration}
