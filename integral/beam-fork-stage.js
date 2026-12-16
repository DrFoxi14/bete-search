'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const stack=process.argv.includes('--ledger-stack')
const detect=stack?require('./ledger-stack').stacks:require('./beam-fork').forks
const dir='data/int-results/integral-'+(stack?'ledger-stack':'beam-fork')
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-'+(stack?'beam-lens':'rest-turn')+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const {staff,line}=c
		const beams=stack?c.beams:[c.beam],beamId=beams[0]
		const beam=r.beams.find(b=>b.id===beamId)
		const group=r.beamGroups.find(a=>beam.stems.every(i=>a.includes(i)))
		const {x,y}=stack?g.masses[c.mass]:g.nodes[c.start],[[x1,y1],[x2,y2]]=c.segment
		r.heads.push({id:head,x,y,staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.stems.push({id:stem,lineId:line,lineIds:[line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[head],beams,beamCount:stack?c.paths.length:1,hypothesis:true,alternatives:[]})
		r.links.headStem.push({headId:head,stemId:stem,contact:stack?'detached':'branch',hypothesis:true})
		group.push(stem)
		for(const id of beams){
			r.beams.find(b=>b.id===id).stems.push(stem)
			r.links.beamStem.push({stemId:stem,beamId:id,contact:'joint',hypothesis:true})
		}
		if(stack){
			for(const edge of c.ledgers){
				const t=r.unexplained.find(a=>a.kind==='trăsătură'&&a.edges?.length===1&&a.edges[0]===edge)
				Object.assign(t,{class:'linie-suplimentară',ledgerHeads:[head],staves:[staff],hypothesis:true})
			}
			r.signals.push({kind:'cap-detașat',heads:[head],stems:[stem],proof:c,hypothesis:true,
				note:'Liniile suplimentare cuprind masa și terminația tijei. Spațiul dintre ele rămâne deschis.'})
		}
		r.signals.push({kind:'grindă-ambiguă',heads:[head],stems:[stem],beamId,proof:c,hypothesis:true,
			note:stack?'Contacte cu cerneală comună la extremitatea grupului. Numărul de grinzi este ipotetic.':'Traseul dintre bifurcație și grindă traversează rândurile portativului. Umplerea și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
