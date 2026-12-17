'use strict'
const {flagReading}=require('./score-flag-choice')
const {joint}=require('./score-joint-reading')
const {coexist,diagnose}=require('./score-coexist')
const {across}=require('./score-bar-branch')
// A local duration intersection cannot by itself justify the choice
// between a half and whole rest. Keep the proposed reading for inspection.
function restDisputes(r,m,reading){
	const out=[]
	for(const part of reading.result.witnesses[0].parts)for(const e of part.readings[0].events){
		const v=m.vars[e.id]
		if(v.kind!=='rest')continue
		const units=[...new Set(v.retained.map(i=>v.choices[i].restUnits).filter(Boolean))]
		if(units.length<2)continue
		const evidence=r.signals.filter(t=>t.symbol===v.ref&&t.proof?.unique&&t.proof.proposed&&t.proof.peers?.length)
		if(evidence.length===1&&evidence[0].proof.peers.every(p=>
			BigInt(p.ticks)-BigInt(p.from)===BigInt(e.ticks)))continue
		out.push({index:part.index,id:e.id,symbol:v.ref,units,chosen:v.choices[e.pick].restUnits})
	}
	return out
}
function pageChains(r,m,v,o,{singleTracks=true,uniform=true}={}){
	const base=joint(m,v,o,across(r))
	const trials=[]
	for(const t of base.results)for(const review of t.review){
		const trial=joint(m,v,o,base.across,review)
		const result=trial.results.find(q=>q.bars.join()===t.bars.join())
		trials.push({review,result,assumptions:trial.assumptions})
	}
	const header=joint(m,v,o,base.across,null,true)
	const tracks=singleTracks?joint(m,v,o,[],null,false,true):null
	const chains=v.timeline.chains.map(chain=>{
		const readings=[],pending=[],disputed=new Map()
		for(const id of chain.ids){
			const same=t=>t.bars.join()===v.systems[id].bars.join()
			const old=base.results.find(same),alt=header.results.find(same)
			const reviews=trials.filter(t=>same(t.result))
			const flag=flagReading(r,m,v,reviews)
			if(old.unique)readings.push({id,source:'base',assumptions:base.assumptions,result:old})
			else if(reviews.length===1&&reviews[0].result.unique)readings.push({id,source:'review',...reviews[0]})
			else if(flag)readings.push({id,source:'flag',...flag})
			else if(alt.unique)readings.push({id,source:'header',assumptions:header.assumptions,result:alt})
			else if(tracks?.results.find(same)?.unique)readings.push({id,source:'tracks',assumptions:tracks.assumptions,result:tracks.results.find(same)})
			else{
				pending.push(id)
				continue
			}
			const rests=restDisputes(r,m,readings.at(-1))
			if(rests.length){
				disputed.set(id,{rests,trial:readings.pop()})
				pending.push(id)
			}
		}
		const alternate=uniform&&require('./score-uniform').uniform(m,v,o,chain,readings)
		if(alternate){
			const {previous,ticks,order,witnesses}=alternate
			return {ids:chain.ids,readings:alternate.readings,pending,witnesses,diagnostics:[],
				uniform:{previous,ticks,order,priorWitnesses:coexist(v,chain,readings)}}
		}
		const witnesses=coexist(v,chain,readings)
		return {ids:chain.ids,readings,pending,witnesses,diagnostics:pending.map(id=>({...diagnose(v,o,id),...disputed.get(id)}))}
	})
	return {unit:m.unit,conditional:true,reconstructed:false,assumptions:v.assumptions,across:base.across,chains}
}
module.exports={pageChains,restDisputes}
