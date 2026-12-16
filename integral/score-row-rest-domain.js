'use strict'
const {join}=require('./score-voices')
// A simultaneous monophonic witness is a reason to reopen the ink,
// never an assertion of meter, rest duration or completeness.
function requests(m,v,marks){
	return marks.map(mark=>{
		const same=s=>s.bars.join()===mark.bars.join()
		const peers=v.systems.filter(same).flatMap(system=>{
			const sides=system.sides.map(i=>v.sides[i])
			const local=sides.find(s=>s.staff===mark.staff)
			if(!local||sides.length<2)return []
			const other=sides.filter(s=>s!==local)
			const present=new Set(local.options.filter(t=>t.voices.length===1).map(t=>t.ticks))
			return join(other,true).flatMap(({ticks})=>{
				if(present.has(ticks))return []
				const variants=local.options.flatMap((t,i)=>{
					if(t.voices.length!==1)return []
					const delta=BigInt(ticks)-BigInt(t.ticks)
					if(delta!==2n*BigInt(m.unit)&&delta!==4n*BigInt(m.unit))return []
					return [{...t,ticks,index:i}]
				})
				if(!variants.length)return []
				const trial=sides.map(s=>s===local?{...s,options:variants}:s)
				return join(trial,true).map(q=>{
					const witness=q.witness.slice(),j=sides.indexOf(local)
					witness[j]=variants[witness[j]].index
					return {ticks,from:local.options[witness[j]].ticks,sides:system.sides,witness}
				})
			})
		})
		const unique=marks.filter(t=>t.staff===mark.staff&&same(t)).length===1
		return {mark,peers,unique,proposed:unique&&peers.length>0}
	})
}
function apply({relations:r},proof){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	const shared={hypothesis:true,source:'pen-row-rest-domain'}
	r.symbols.push({...shared,id,staff:proof.mark.staff,kind:'pauză-ambiguă',edges:[],masses:[proof.mark.mass],strokes:[],duration:null})
	r.signals.push({...shared,kind:'atribuire-ambiguă',symbol:id,heads:[],stems:[],proof})
}
module.exports={requests,apply}
