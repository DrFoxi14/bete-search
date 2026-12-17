'use strict'
const {rests}=require('./pen-empty-rest')
const {project}=require('./score-system-bars')
const key=s=>[s.staff,...s.bars].join()
function timing(slot,model,groups){
	const same=t=>t.bars.join()===slot.bars.join()&&t.staff!==slot.staff
	const peers=[]
	function add(lines,times){
		if(times.includes(null))return
		peers.push({staff:lines.map(t=>t.staff),ticks:[...new Set(times.map(t=>String(BigInt(t))))]})
	}
	for(const s of model.sides.filter(same))add([s],s.options.map(t=>t.ticks))
	for(const g of groups){
		const lines=g.lines.filter(same)
		if(!lines.length)continue
		const times=[]
		for(const q of g.solutions){
			const set=new Set(lines.map(t=>t.options[q.picks[g.lines.indexOf(t)]].ticks).filter(t=>t!==null))
			if(set.size<=1)times.push([...set][0]??null)
		}
		add(lines,times)
	}
	const targets=peers.length?peers[0].ticks.filter(t=>peers.every(p=>p.ticks.includes(t))):null
	return {peers,targets}
}
function review(input,im,system,prior){
	const model=prior.separated?.model||system.model,groups=prior.ownerJoin.groups
	const covered=new Set(groups.flatMap(g=>g.lines.map(key)))
	const slots=model.blocked.filter(s=>!s.events.length&&!covered.has(key(s)))
	const relations=project(input.relations,system.links)
	const results=rests({...input,relations},im,slots)
	const intervals=slots.map(({staff,bars,open})=>{
		const slot={staff,bars,open}
		const evidence=results.find(t=>key(t)===key(slot))
		if(!evidence)return slot
		const measureRest=evidence.claims.length===1&&!evidence.repeats.length
		return {...slot,evidence,measureRest,ticks:null,unassigned:true,
			request:measureRest?timing(slot,model,groups):null}
	})
	return {conditional:true,reconstructed:false,intervals}
}
module.exports={review,timing}
