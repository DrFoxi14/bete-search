'use strict'
// Reference-only inventory. A partial repeat is not a playback instruction.
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const root='data/int-results/'
const {report,collective,sum}=require('../'+root+'repeat-pairs.json')
const entries=[]
for(const page of pages){
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const n of nodes.filter(n=>n.cls==='repeat')){
		const here=t=>t.page===page&&t.group===n.id
		const individual=report.filter(here),joint=collective.filter(here)
		const dots=individual.flatMap(t=>t.dots.map(d=>d.id))
		const unpaired=individual.flatMap(t=>t.dots.filter(d=>d.unpaired).map(d=>d.id))
		const paired=joint.flatMap(t=>t.tips.map(d=>d.id))
		// Both sides can share the same physical boundary. Count bar
		// coverage separately from the ownership of the near bar.
		const boundary=[...individual.flatMap(t=>t.bars.map(b=>b.id)),...joint.map(t=>t.anchor)]
		const bars=boundary.filter(i=>n.out.includes(i))
		const contextOnly=boundary.filter(i=>!n.out.includes(i))
		const anchors=individual.map(t=>t.bars[t.side==='before'?0:t.bars.length-1].id).concat(joint.map(t=>t.anchor))
		assert(anchors.every(i=>bars.includes(i)))
		const recovered=[...dots,...paired,...bars]
		assert.equal(new Set(recovered).size,recovered.length)
		assert(recovered.every(i=>n.out.includes(i)))
		const missing=n.out.filter(i=>!recovered.includes(i)).map(id=>({id,kind:byId.get(id).cls}))
		entries.push({page,id:n.id,dots,unpaired,paired,bars,anchors,contextOnly,missing})
	}
}
assert.equal(entries.flatMap(t=>t.unpaired).length,sum.unpaired)
assert.equal(entries.flatMap(t=>t.dots).length,sum.dots)
assert.equal(entries.flatMap(t=>t.paired).length,2*sum.joinedPairs)
const missing=entries.flatMap(t=>t.missing)
assert.equal(missing.filter(m=>m.kind==='repeatDot').length+sum.dots+2*sum.joinedPairs,sum.gt)
fs.writeFileSync(root+'repeat-coverage.json',JSON.stringify(entries,null,2))
console.log({repeatGroups:entries.length,individualAndBarsPresent:entries.filter(t=>!t.paired.length&&!t.missing.length).length,missing})
