'use strict'
const {evalPage}=require('../../tools/muscima/evaluate')
const {pages}=require('../../data/muscima-pp/splits.json').waves.v1
const assert=require('node:assert/strict')
const total={}
for(const [name,dir] of Object.entries({initial:'data/muscima-pp/out/D5',review:'data/int-results/integral-chord-contacts'})){
	const sum=total[name]={}
	for(const page of pages){
		const r=evalPage(page,dir)
		assert(!r.error)
		for(const k of ['heads','stems','beams','bars','headStem','stemBeam']){
			const item=r[k],link=k==='headStem'||k==='stemBeam'
			const gt=k==='heads'?item.gtMain:item.gt
			const hits=k==='heads'?item.tpMain:link?item.recalled:item.found
			const falseCalls=link?item.wrong:item.fp.length
			const t=sum[k]??={gt:0,hits:0,misses:0,falseCalls:0,unverified:0}
			t.gt+=gt
			t.hits+=hits
			t.misses+=gt-hits
			t.falseCalls+=falseCalls
			if(link)t.unverified+=item.unverifiable
		}
	}
}
console.log(JSON.stringify(total,null,2))
