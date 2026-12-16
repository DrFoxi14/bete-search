'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {terminalSample}=require('./terminal-sample')
const {supported}=require('./anchor-cycle')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const touched={},unmatched=[]
const sum={eligible:0,offInk:0,reconnected:0,stillBroken:0,validLost:0,pagesAffected:0}
for(const page of pages){
	const {res:{graph:g}}=require('../data/int-results/integral-rest-branch/'+page+'.json')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const black=([x,y])=>Boolean(im.v[Math.round(x)+im.width*Math.round(y)])
	const trace={}
	evalPage(page,'data/int-results/integral-rest-terminal',trace)
	const known=new Set([...trace.heads.map(t=>t[1]),...trace.stemIds,...trace.beams.flatMap(t=>t[1])])
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const refs=nodes.filter(t=>t.cls.startsWith('notehead')||t.cls==='stem'||t.cls==='beam')
	let affected=false
	for(const e of g.edges)for(const v of [e.a,e.b]){
		const corrected=terminalSample(e,g.nodes,v)
		if(!corrected)continue
		sum.eligible++
		const n=g.nodes[v],pixel=n.pixels[0]
		const reverse=terminalSample({...e,a:e.b,b:e.a,points:[...e.points].reverse()},g.nodes,v)
		assert.deepEqual(reverse.points.reverse(),corrected.points)
		assert.deepEqual(e.points[e.a===v?0:e.points.length-1],[n.x,n.y])
		if(black([n.x,n.y])){
			if(supported([e],g.nodes,im)&&!supported([corrected],g.nodes,im))sum.validLost++
			continue
		}
		sum.offInk++
		affected=true
		assert(!supported([e],g.nodes,im))
		if(black(pixel)&&supported([corrected],g.nodes,im)){
			sum.reconnected++
			for(const t of refs){
				const x=pixel[0]-t.left,y=pixel[1]-t.top
				if(x<0||y<0||x>=t.w||y>=t.h||!t.mask[x+y*t.w])continue
				const key=page+'/'+t.id
				if(touched[key])continue
				touched[key]=t.cls
				if(!known.has(t.id))unmatched.push({page,ref:t.id,cls:t.cls,edge:e.id})
			}
		}
		else sum.stillBroken++
	}
	if(affected)sum.pagesAffected++
}
assert.equal(sum.reconnected+sum.stillBroken,sum.offInk)
assert.equal(sum.validLost,0)
console.log(sum,{references:Object.keys(touched).length,unmatched})
