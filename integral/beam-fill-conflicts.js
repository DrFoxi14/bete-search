'use strict'
const {underFull}=require('./joint-rhythm')
const sorted=xs=>[...new Set(xs)].sort((a,b)=>a-b)
const byId=(a,b)=>a.id-b.id
// Under fixed ownership, one ordinary notehead and one incident beam
// cannot both retain their readings. Compute all inclusion-minimal covers
// of these pairs. Never rank by number of edits or alter the source graph.
function repairs(conflicts,bars){
	let sets=[[]]
	for(const {head,beam} of conflicts){
		const keys=['h'+head,'b'+beam]
		const next=[]
		for(const s of sets){
			if(keys.some(k=>s.includes(k)))next.push(s)
			else for(const k of keys)next.push([...s,k])
		}
		sets=next.filter((s,i)=>!next.some((t,j)=>(t.length<s.length||t.length===s.length&&j<i)&&t.every(k=>s.includes(k))))
	}
	return sets.map(s=>{
		const full=sorted(s.filter(k=>k[0]==='h').map(k=>Number(k.slice(1))))
		const remove=sorted(s.filter(k=>k[0]==='b').map(k=>Number(k.slice(1))))
		const lost=bars.filter(b=>remove.includes(b.id)).flatMap(b=>b.stems.map(i=>[i,b.id]))
		return {full,remove,lost,duration:null}
	})
}
function diagnose(r,g,target=null){
	if(!g.issues.includes('hollow-with-beam'))return null
	const sites=r.stems.filter(s=>g.members.includes(s.id)).sort(byId)
	const bars=r.beams.filter(b=>b.stems.some(i=>g.members.includes(i))).map(b=>({id:b.id,stems:sorted(b.stems)})).sort(byId)
	const conflicts=[]
	for(const s of sites)for(const h of sorted(s.heads)){
		if(r.heads.find(q=>q.id===h)?.hollow!==true)continue
		for(const b of bars)if(b.stems.includes(s.id))conflicts.push({head:h,stem:s.id,beam:b.id})
	}
	const base={members:sorted(g.members),issues:g.issues,conflicts,duration:null,
		scope:['ordinary-rhythmic-beams','fixed-head-ownership','whole-beam-contacts','one-voice'],
		unresolved:['other-voices','alternative-segmentation','partial-contacts']}
	if(!conflicts.length||g.issues.some(i=>['missing-stem','head-ownership','head-links','stem-links','beam-links',
		'duplicate-head','duplicate-beam','duplicate-incidence','overlapping-groups','open-boundary','invalid-group'].includes(i))){
		return {...base,status:'invalid-incidence',repairs:[],reading:null}
	}
	const choices=repairs(conflicts,bars)
	const preserve=choices.find(t=>!t.remove.length)
	// Only the counterfactual retaining the connected component can
	// use its rhythm domain. The other repairs can split the voice.
	const residual=r.signals.filter(t=>t.kind==='contradicție-umplere'&&t.stems?.some(i=>g.members.includes(i)))
		.filter(t=>!t.heads?.length||t.heads.some(h=>!preserve.full.includes(h))||t.flagCount)
	const reading=residual.length?null:underFull(r,g,preserve.full,target)
	return {...base,status:'conflict',repairs:choices,reading}
}
module.exports={diagnose,repairs}
