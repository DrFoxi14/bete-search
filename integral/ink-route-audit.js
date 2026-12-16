'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {routes}=require('./ink-route')
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const root='data/int-results/',stage='beam-dot-hooks'
const ledger=require('../'+root+'pair-ledger-'+stage+'.json')
const report=[],sum={pages:0,paths:0,pairs:0,touchingMasks:{stem:0,beam:0}}
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(root+'integral-'+stage+'/'+page+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>{
		const ctx=index(input),route=routes(ctx,im)
		return Array.from(ctx.raw.keys()).filter(ctx.free).map(route).filter(Boolean)
	}
	const paths=run()
	sum.pages++
	sum.paths+=paths.length
	const g=input.res.graph
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	for(const l of input.res.lines)l.points.reverse()
	assert.deepEqual(run(),paths)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=new Map(input.res.lines.map(l=>[l.id,l.points]))
	const targets=ledger.report.find(t=>t.page===page).missing.filter(m=>m.gap==='both'&&m.beams.length)
	const refs=new Set(targets.flatMap(t=>[t.stem,...t.beams]))
	sum.pairs+=targets.length
	for(const id of refs){
		const n=byId.get(id)
		const inside=([x,y])=>{
			const u=Math.round(x)-n.left,v=Math.round(y)-n.top
			return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
		}
		const matches=paths.map(t=>({...t,hits:lines.get(t.line).filter(inside).length,total:lines.get(t.line).length}))
			.filter(t=>t.hits).sort((a,b)=>b.hits-a.hits)
		if(matches.length)sum.touchingMasks[n.cls]++
		report.push({page,id,cls:n.cls,matches})
	}
}
fs.writeFileSync(root+'ink-route.json',JSON.stringify({sum,report},null,2))
console.log(sum)
