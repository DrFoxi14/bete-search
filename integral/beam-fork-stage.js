'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {forks}=require('./beam-fork')
const dir='data/int-results/integral-beam-fork'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-rest-turn/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	for(const c of forks(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const {staff,beam:beamId,line}=c
		const beam=r.beams.find(b=>b.id===beamId)
		const group=r.beamGroups.find(a=>beam.stems.every(i=>a.includes(i)))
		const {x,y}=g.nodes[c.start],[[x1,y1],[x2,y2]]=c.segment
		r.heads.push({id:head,x,y,staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.stems.push({id:stem,lineId:line,lineIds:[line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[head],beams:[beamId],beamCount:1,hypothesis:true,alternatives:[]})
		r.links.headStem.push({headId:head,stemId:stem,contact:'branch',hypothesis:true})
		r.links.beamStem.push({stemId:stem,beamId,contact:'joint',hypothesis:true})
		group.push(stem)
		beam.stems.push(stem)
		r.signals.push({kind:'grindă-ambiguă',heads:[head],stems:[stem],beamId,proof:c,hypothesis:true,
			note:'Traseul dintre bifurcație și grindă traversează rândurile portativului. Umplerea și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
