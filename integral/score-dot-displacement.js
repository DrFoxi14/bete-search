'use strict'
const {candidates}=require('./pen-dot-displacement')
const group=require('./pen-group-displacement')
const {resolve}=require('./score-system')
function project(base,trial){
	const r=base.relations,heads=r.heads.slice(),headStem=r.links.headStem.slice(),signals=r.signals.slice()
	for(const q of trial.claims){
		const i=heads.findIndex(h=>h.id===q.head),h=heads[i]
		const j=headStem.findIndex(t=>t.stemId===q.stem&&t.headId===q.head)
		const mass=base.res.graph.masses[q.dot??q.mass]
		if(!h||j<0||mass.x!==h.x||mass.y!==h.y)throw Error('Stale displaced head')
		heads[i]={id:h.id,staff:q.staff,...q.point,stems:[q.stem],size:[0,0],hollow:false,
			pos:null,duration:null,hypothesis:true,alternatives:[],source:q.dot==null?'pen-group-displacement':'pen-dot-displacement'}
		headStem[j]={stemId:q.stem,headId:q.head,hollow:false,contact:q.dot==null?'terminal':'branch',hypothesis:true}
		if(q.dot==null){
			for(let k=signals.length-1;k>=0;k--){
				const t=signals[k]
				if(t.kind==='umplere-ambiguă'&&t.heads?.length===1&&t.heads[0]===q.head)signals.splice(k,1)
			}
			signals.push({kind:'semn-de-grup-ambiguu',heads:[q.head],stems:[q.stem],items:[{kind:'masă',id:q.mass}],
				source:'pen-group-displacement',hypothesis:true,prior:{head:h,link:r.links.headStem[j]}})
			continue
		}
		signals.push({kind:'punct-ambiguu',heads:[q.head],stems:[q.stem],dots:1,items:[{kind:'masă',id:q.dot}],
			source:'pen-dot-displacement',hypothesis:true,prior:{head:h,link:r.links.headStem[j]}})
	}
	return {...base,relations:{...r,heads,links:{...r.links,headStem},signals}}
}
function review(input,im){
	const all=[...candidates(input,im),...group.candidates(input,im)]
	const claims=all.filter(q=>!all.some(t=>q!==t&&(q.head===t.head||q.stem===t.stem)))
	const trial={conditional:true,reconstructed:false,claims}
	if(!trial.claims.length)return trial
	const model=resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		q.duration=null
		q.groupUnresolved=q.dot==null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>{
			const c=v.choices[i]
			return {dots:c.d,ticks:String(c.ticks),synchronized:!v.excludedOnlyBySynchrony.includes(i)}
		})
	}
	return trial
}
module.exports={review,project}
