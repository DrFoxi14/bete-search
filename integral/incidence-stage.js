'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {incidence}=require('./beam-incidence')
const {index}=require('./cross-index')
const dir='data/int-results/integral-incidence'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-staff-cycle/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input)
	const {r,raw}=ctx,changes=[]
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const stem=i=>r.stems.find(s=>s.id===i)
	const order=i=>{
		const h=r.heads.find(h=>h.id===stem(i).heads[0])
		return h.x*r.frame.d[0]+h.y*r.frame.d[1]
	}
	for(const {members,line,hooks} of incidence(ctx,im)){
		r.beamGroups.push([...members].sort((a,b)=>order(a)-order(b)))
		for(const part of [{line,stems:members},...hooks.map(t=>({line:t.line,stems:[t.stem]}))]){
			const beamId=1+Math.max(-1,...r.beams.map(t=>t.id))
			r.beams.push({id:beamId,lineId:part.line,lineIds:[part.line],stems:part.stems,hypothesis:true,...raw.get(part.line).seg})
			for(const stemId of part.stems){
				const s=stem(stemId)
				s.beams.push(beamId)
				s.beamCount=s.beams.length
				r.links.beamStem.push({stemId,beamId,hypothesis:true})
			}
			changes.push({beamId,...part})
		}
	}
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
}
