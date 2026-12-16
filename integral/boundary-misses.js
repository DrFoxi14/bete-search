'use strict'
// Reference-only inventory. Sample counts describe overlap, not ownership.
// Preserve every tie. None of these candidates enter the relation graph.
const fs=require('fs')
const assert=require('assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {name}=require('./beam-stages').select('system-boundaries')
const root='data/int-results/',dir=root+'integral-'+name
const counts={},records=[]
let total=0
for(const page of pages){
	const {bars}=evalPage(page,dir)
	total+=bars.gt-bars.found
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {raw,free,r,rows}=index(JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8')))
	for(const {id} of bars.gtMissed){
		const n=byId.get(id)
		let maximum=0
		const lines=[]
		for(const [line,l] of raw){
			const hits=l.points.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length
			if(!hits||hits<maximum)continue
			if(hits>maximum)lines.length=0
			maximum=hits
			const owners=[]
			if(free(line))owners.push('free')
			if(rows.has(line))owners.push('row')
			for(const field of ['stems','beams','barlines'])if(r[field].some(t=>t.lineIds.includes(line)))owners.push(field)
			if(!owners.length)owners.push('reserved')
			lines.push({line,hits,total:l.points.length,owners})
		}
		const label=[...new Set(lines.flatMap(t=>t.owners))].sort().join('+')||'absent'
		counts[label]=(counts[label]||0)+1
		records.push({page,id,label,lines})
	}
}
assert.equal(records.length,total)
const tied=records.filter(t=>t.lines.length>1).length
fs.writeFileSync(root+name+'-misses.json',JSON.stringify({counts,tied,records},null,'\t'))
console.log({counts,tied,total})
