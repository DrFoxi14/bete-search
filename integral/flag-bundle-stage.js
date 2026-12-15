'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const cross=process.argv.includes('--flag-cross')
const bundles=cross?require('./flag-cross').crosses:require('./flag-bundle').bundles
const source=cross?'flag-bundle':'ledger-pair'
const dir='data/int-results/integral-'+(cross?'flag-cross':'flag-bundle')
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-'+source+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=bundles(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const staff=c.staff,heads=[],stems=[]
		const first=1+Math.max(0,...r.beams.map(b=>b.id))
		const rails=cross?[c.inner]:[c.inner,c.outer]
		const both=rails.map((_,j)=>first+j)
		for(const [i,p] of c.parts.entries()){
			const id=head+i,sid=stem+i
			const [x,y]=p.position,{x:x1,y:y1}=g.nodes[p.start],{x:x2,y:y2}=g.nodes[p.tip]
			const alternatives=p.open?both.map((_,j)=>({source:'contact-terminal',beamCount:j+1,beams:both.slice(0,j+1)})):[]
			r.heads.push({id,x,y,lineId:p.head,staff,stems:[sid],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
			r.stems.push({id:sid,lineId:p.line,lineIds:[p.line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
				heads:[id],beams:p.open?[first]:both,beamCount:p.open?null:both.length,hypothesis:true,alternatives})
			r.links.headStem.push({headId:id,stemId:sid,contact:'detached',hypothesis:true})
			if(cross){
				const item=r.unexplained.find(t=>t.id===p.ledger&&t.kind==='trăsătură')
				r.unexplained[r.unexplained.indexOf(item)]={...item,class:'linie-suplimentară',ledgerHeads:[id],staves:[staff],hypothesis:true}
			}
			heads.push(id)
			stems.push(sid)
		}
		const s=r.stems.find(t=>t.id===c.anchor),h=r.heads.find(t=>t.id===s.heads[0])
		const flag=r.signals.find(t=>t.kind==='steag-ambiguu'&&t.stems?.includes(s.id))
		const prior={stem:s,head:h,flag}
		r.heads[r.heads.indexOf(h)]={...h,duration:null}
		r.stems[r.stems.indexOf(s)]={...s,alternatives:(s.alternatives||[]).filter(a=>a.source!=='steag'),beams:both,beamCount:both.length,hypothesis:true}
		r.signals=r.signals.filter(t=>t!==flag)
		heads.push(h.id)
		stems.push(s.id)
		c.bars=rails.map(({line},j)=>({line,members:stems.map((_,i)=>i).filter(i=>!j||!c.parts[i]?.open)}))
		for(const [j,{line,members}] of c.bars.entries()){
			const id=both[j],ss=members.map(i=>stems[i])
			const {path,edges}=rails[j]
			const lineIds=cross?[line,c.extension.line]:[line]
			const pts=c.fused?ctx.raw.get(line).points:path.map(i=>[g.nodes[i].x,g.nodes[i].y])
			const [x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			r.beams.push({id,lineId:line,lineIds,edges:cross?[...edges,...c.extension.edges]:edges,x1,y1,x2,y2,stems:ss,hypothesis:true,open:cross||ss.length!==stems.length})
			for(const stemId of ss)r.links.beamStem.push({stemId,beamId:id,contact:'joint',hypothesis:true})
		}
		r.beamGroups.push(stems)
		r.signals.push({kind:'grindă-ambiguă',heads,stems,proof:c,prior,hypothesis:true,
			note:cross?'Traseul continuă dincolo de tija interioară. Proprietarul capătului opus rămâne deschis.':c.fused?'Traseele au o joncțiune comună. Capetele sunt separate de tije, iar durata rămâne deschisă.':'Trasee independente în cerneala atribuită unui steag. La contactul terminal rămân posibile ambele numere de grinzi.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
