'use strict'
function withdraw(r,c,owner){
	const bars=r.barlines.filter(b=>b.staves.includes(c.staff)).sort((a,b)=>a.U-b.U)
	const slot=bars.findIndex(b=>b.id===c.bar)
	const prior={bar:bars[slot],index:r.barlines.indexOf(bars[slot]),records:[]}
	r.barlines.splice(prior.index,1)
	const omit=a=>a.filter(i=>i!==c.bar)
	for(const key of ['groups','signals','residual','disagree','unexplained']){
		for(const [i,t] of r[key].entries()){
			const measures=t.measures?.filter(m=>m.bars.includes(c.bar)||m.crosses?.includes(c.bar))||[]
			const linked=t.touches?.barlines?.includes(c.bar)
			const units=key==='signals'?t.bars?.filter(v=>v.bars?.includes(c.bar))||[]:[]
			const group=key==='groups'&&t.bars.includes(c.bar)
			if(!group&&!linked&&!units.length&&!measures.length)continue
			prior.records.push({key,i,value:structuredClone(t)})
			if(group)t.bars=omit(t.bars)
			if(linked){
				t.touches.barlines=omit(t.touches.barlines)
				if(owner!=null)t.touches.stems=[...new Set([...t.touches.stems,owner])]
			}
			for(const a of units){
				a.bars=omit(a.bars)
				a.units=a.units.map(omit).filter(u=>u.length)
			}
			for(const m of measures){
				if(m.bars[0]===c.bar)m.bars[0]=bars[slot-1]?.id??null
				if(m.bars[1]===c.bar)m.bars[1]=bars[slot+1]?.id??null
				if(m.crosses)m.crosses=omit(m.crosses)
			}
		}
	}
	return prior
}
module.exports={withdraw}
