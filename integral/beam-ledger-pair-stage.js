'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-ledger-pair')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const stems=[c.source,c.target].map(i=>r.stems.find(s=>s.id===i))
		const h=r.heads.find(t=>t.id===c.head),link=r.links.headStem.find(t=>t.headId===h.id)
		const records=[c.stroke,...c.supports].map(i=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===i))
		const retired=r.signals.filter(t=>t.heads?.includes(h.id)&&(t.kind==='cap-prin-gol'||
			t.kind==='punct-ambiguu'&&t.items?.some(i=>c.supports.includes(i.id))))
		const before=structuredClone({stems,h,link,records,signals:retired.map(t=>[r.signals.indexOf(t),t])})
		r.signals=r.signals.filter(t=>!retired.includes(t))
		const id=1+Math.max(-1,...r.heads.map(t=>t.id),...(r.ownershipConflicts||[]).map(t=>t.head))
		const heads=[id,h.id]
		h.stems=[c.target]
		h.hypothesis=true
		h.duration=null
		r.heads.push({id,x:c.x,y:c.y,staff:h.staff,stems:[c.source],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		for(const [i,s] of stems.entries()){
			s.heads=[heads[i]]
			s.hypothesis=true
			const next={headId:heads[i],stemId:s.id,contact:'detached',hypothesis:true}
			if(i)r.links.headStem[r.links.headStem.indexOf(link)]=next
			else r.links.headStem.push(next)
		}
		records[0].touches.heads.push(id)
		for(const t of records.slice(1))Object.assign(t,{class:'linie-suplimentară',ledgerHeads:[id],hypothesis:true})
		r.signals.push({kind:'cap-ambiguu',heads,stems:[c.source,c.target],before,proof:c,hypothesis:true,
			items:records.map(t=>({kind:t.kind,id:t.id})),note:'Cele două atribuiri respectă ordinea liniilor suplimentare. Contactele cu tijele și duratele rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
