'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {partition,nested}=require('./beam-partition')
const {pockets}=require('./beam-pocket')
const {index}=require('./cross-index')
const circuit=process.argv.includes('--circuit')
const loop=process.argv.includes('--staff-loop')
const dir='data/int-results/integral-'+(loop?'staff-loop':circuit?'circuit':'partition')
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-'+(loop?'rejoin':circuit?'shaft':'incidence')+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input)
	const {r,raw}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const changes=loop?[]:circuit?require('./beam-circuit').separate(ctx,im):[...partition(ctx,im),...nested(ctx,im)]
	for(const c of changes){
		if(c.parts){
			const b=r.beams.find(t=>t.id===c.parent)
			c.children=[b.id,1+Math.max(...r.beams.map(t=>t.id))]
			const bars=c.parts.map(({line,stems},i)=>({id:c.children[i],lineId:line,lineIds:[line],stems,hypothesis:true,...raw.get(line).seg}))
			r.beams[r.beams.indexOf(b)]=bars[0]
			r.beams.push(bars[1])
			r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==b.id)
			for(const s of r.stems.filter(s=>b.stems.includes(s.id))){
				const childIds=bars.filter(t=>t.stems.includes(s.id)).map(t=>t.id)
				s.beams=s.beams.flatMap(i=>i===b.id?childIds:[i])
				for(const beamId of childIds)r.links.beamStem.push({stemId:s.id,beamId,hypothesis:true})
			}
		}else{
			for(const s of r.stems.filter(s=>c.stems.includes(s.id))){
				s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'prior incidence'}]
				s.beamCount=s.beams.length
			}
		}
	}
	fs.copyFileSync(base+".meta.json",dir+"/"+page+".meta.json")
	const proposals=loop?require('./staff-loop').loops(ctx,im):circuit?[]:pockets(ctx,im,changes)
	for(const pocket of proposals){
		const {head:h,stem}=pocket
		const mentions=t=>t.heads?.includes(h.id)
		const signals=r.signals.filter(mentions)
		if(!signals.length||!signals.every(t=>t.kind==='contradicție-umplere'&&t.heads.length===1))continue
		const links=r.links.headStem.filter(t=>t.headId===h.id)
		if(links.length!==1||links[0].stemId!==stem)continue
		const s=r.stems.find(t=>t.id===stem)
		s.heads=s.heads.filter(i=>i!==h.id)
		r.heads=r.heads.filter(t=>t!==h)
		r.links.headStem=r.links.headStem.filter(t=>t.headId!==h.id)
		r.signals=r.signals.filter(t=>!mentions(t))
		for(const u of r.unexplained)if(u.touches?.heads?.includes(h.id)){
			u.touches.heads=u.touches.heads.filter(i=>i!==h.id)
			u.touches.retiredHeads=[...(u.touches.retiredHeads||[]),h.id]
		}
		changes.push({pocket,signals,links})
	}
	if(changes.length)console.log(page,JSON.stringify(changes))
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
