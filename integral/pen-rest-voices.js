'use strict'
const assert=require('node:assert/strict')
const {voices}=require('./score-voice-identity')
// Voice witnesses are partitions. Compare membership and choices,
// independent of the order in which the solver visited the blocks.
function verify(page,base,stage,signals){
	const prior=voices(base,page),next=voices(stage,page)
	const stems=new Map(signals.map(t=>[t.symbol,t.proof.stem]))
	function signatures(score,restore){
		const name=([kind,id])=>restore&&kind==='rest'&&stems.has(id)?'stem/'+stems.get(id):kind+'/'+id
		const result=new Set()
		for(const side of score.sides)for(const opt of side.options){
			const picks=opt.picks.map((q,i)=>{
				const id=side.ids[i]
				if(!restore||id[0]!=='rest'||!stems.has(id[1]))return [name(id),q]
				if(q.reading!=='note')return null
				const {reading,stem,head,...choice}=q
				assert.equal(stem,stems.get(id[1]))
				return [name(id),choice]
			})
			if(picks.includes(null))continue
			const partition=opt.voices.map(v=>v.map(name).sort().join(',')).sort()
			result.add(JSON.stringify([side.staff,side.bars,opt.ticks,partition,picks.sort()]))
		}
		return result
	}
	assert.deepEqual(signatures(next,true),signatures(prior,false))
}
module.exports={verify}
