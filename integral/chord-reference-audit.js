'use strict'
// V1 reference only. Keep the per-head annotations as written, including
// differences between heads on one stem. Never propagate a missing edge.
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const counts={pages:pages.length,shared:0,beamed:0,differentBeams:0,differentCounts:0,differentDots:0,multipleStems:0}
const cases=[]
for(const page of pages){
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const owners=new Map()
	for(const h of nodes.filter(n=>n.cls.startsWith('notehead'))){
		const ids=cls=>h.out.filter(i=>byId.get(i).cls===cls).sort((a,b)=>a-b)
		const stems=ids('stem'),beams=ids('beam'),dots=ids('augmentationDot').filter(i=>byId.get(i).in.includes(h.id))
		for(const id of stems){
			if(!owners.has(id))owners.set(id,[])
			owners.get(id).push({head:h.id,cls:h.cls,stems,beams,dots})
		}
	}
	for(const [stem,heads] of owners){
		if(heads.length<2)continue
		counts.shared++
		if(heads.some(h=>h.beams.length))counts.beamed++
		const differs=f=>new Set(heads.map(f)).size>1
		const issues=[]
		if(differs(h=>h.beams.join()))issues.push('differentBeams')
		if(differs(h=>h.beams.length))issues.push('differentCounts')
		if(differs(h=>h.dots.length))issues.push('differentDots')
		if(heads.some(h=>h.stems.length>1))issues.push('multipleStems')
		for(const k of issues)counts[k]++
		if(issues.length)cases.push({page,stem,issues,heads})
	}
}
fs.writeFileSync('data/int-results/chord-reference-v1.json',JSON.stringify({counts,cases},null,'\t'))
console.log(counts)
