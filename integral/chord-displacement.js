'use strict'
// States at each rank carry the attainable constant shifts and whether a
// nonconstant sequence exists. No paths between notes are assumed.
function translations(left,right){
	if(left.length!==right.length||left.length<2)return
	let prior=[]
	for(let k=0;k<left.length;k++){
		const next=[]
		for(const a of left[k])for(const b of right[k]){
			const d=b-a
			let same=k===0,mixed=false
			for(const p of prior){
				if(p.a>=a||p.b>=b)continue
				if(p.same&&p.b-p.a===d)same=true
				if(p.mixed||p.same&&p.b-p.a!==d)mixed=true
			}
			if(same||mixed)next.push({a,b,same,mixed})
		}
		prior=next
	}
	const shifts=[...new Set(prior.filter(p=>p.same).map(p=>p.b-p.a))].sort((a,b)=>a-b)
	return {shifts,canDiffer:prior.some(p=>p.mixed),conflict:!prior.length}
}
function compare(left,right,groups,net){
	const {components,get}=net
	const ordered=[left,right].map(s=>{
		const g=groups.find(g=>g.stem===s.id&&!g.partial&&!g.conflict)
		if(!g||g.heads.length!==s.heads.length)return
		const c=components.find(c=>c.heads.includes(g.heads[0]))
		if(!c||c.conflict||c.heads.length!==g.heads.length)return
		return g.heads
	})
	const [a,b]=ordered
	if(!a||!b||a.length!==b.length||a.some(id=>b.includes(id)))return
	return {ordered,...translations(a.map(get),b.map(get))}
}
module.exports={translations,compare}
