'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {rejoin}=require('./beam-rejoin')
const dir='data/int-results/integral-rejoin'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-circuit/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input)
	const {r}=ctx
	const changes=rejoin(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const b=r.beams.find(t=>t.id===c.beam)
		const group=r.beamGroups.find(ids=>ids.includes(b.stems[0]))
		const links=[{beam:b.id,stems:[c.stem]},...c.extensions]
		const stems=r.stems.filter(s=>links.some(t=>t.stems.includes(s.id)))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const beams=r.beams.filter(t=>links.some(a=>a.beam===t.id))
		c.previous=structuredClone({stems,heads,beams})
		group.push(c.stem)
		group.sort((a,b)=>a-b)
		for(const t of links){
			const bar=beams.find(v=>v.id===t.beam)
			if(t.line!==undefined)Object.assign(bar,ctx.raw.get(t.line).seg,{lineId:t.line,lineIds:[t.line]})
			bar.hypothesis=true
			bar.stems.push(...t.stems)
			bar.stems.sort((a,b)=>a-b)
			for(const stemId of t.stems){
				stems.find(s=>s.id===stemId).beams.push(t.beam)
				r.links.beamStem.push({stemId,beamId:t.beam,hypothesis:true})
			}
		}
		for(const s of stems){
			s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'prior incidence'}]
			s.beamCount=s.beams.length
			s.hypothesis=true
		}
		for(const h of heads)h.duration=null
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
