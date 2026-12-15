'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {staffCycles}=require('./staff-cycle')
const {incidence}=require('./beam-incidence')
for(const [stage,detect] of [['cross',staffCycles],['staff-cycle',incidence]]){
	let count=0
	for(const page of pages){
		const input=JSON.parse(require('fs').readFileSync('data/int-results/integral-'+stage+'/'+page+'.json','utf8'))
		const im=decodeGray('data/muscima-pp/images/'+page+'.png')
		const {res}=input
		const withEdges=edges=>index({...input,res:{...res,graph:{...res.graph,edges}}})
		const expected=detect(index(input),im)
		const reversed=res.graph.edges.map(e=>({...e,a:e.b,b:e.a,points:[...e.points].reverse()})).reverse()
		assert.deepEqual(detect(withEdges(reversed),im),expected,page+' reversal')
		for(const p of expected){
			const beams=p.beams??[p.line,...p.hooks.map(h=>h.line)]
			for(const line of beams){
				const remaining=res.graph.edges.filter(e=>!e.lineIds.includes(line))
				assert(!detect(withEdges(remaining),im).some(q=>(q.beams??[q.line,...q.hooks.map(h=>h.line)]).includes(line)))
			}
			if(p.xy)for(const [x,y] of [p.xy,p.known]){
				const k=y*im.width+x,ink=im.v[k]
				im.v[k]=0
				assert(!detect(index(input),im).some(q=>q.anchor===p.anchor))
				im.v[k]=ink
			}
			if(p.members){
				const copy=structuredClone(input.relations)
				copy.beamGroups.push([p.members[0]])
				assert(!detect(index({...input,relations:copy}),im).some(q=>q.line===p.line),page+' competing assignment')
			}
			count++
		}
	}
	assert(count>0)
	console.log(stage,count,'proposals tested')
}
