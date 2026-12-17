'use strict'
const {evalPage}=require('../tools/muscima/evaluate')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
function summarize(outDir,useInkPaths=false){
	const sums={}
	for(const page of pages){
		const result=evalPage(page,outDir,null,{useInkPaths})
		for(const k of ['heads','stems','beams','bars','flags','dots','ledgers','headStem','stemBeam']){
			const v=result[k],t=sums[k]??={total:0,found:0,errors:0}
			t.total+=v.gtMain??v.gt
			t.found+=v.tpMain??v.found??v.recalled
			t.errors+=v.fp?.length??v.fp??v.wrong
			if(v.unverifiable!==undefined)t.unverifiable=(t.unverifiable||0)+v.unverifiable
		}
	}
	return sums
}
const out='data/int-results/integral-pen-detached-conflict'
console.table(summarize('data/muscima-pp/out/D5'))
console.table(summarize(out))
console.table(summarize(out,true))
