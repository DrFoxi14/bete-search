'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('opposed-ledger')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const stem=r.stems.find(t=>t.id===c.stem),head=r.heads.find(t=>t.id===c.head)
		const index=r.links.headStem.findIndex(t=>t.stemId===stem.id&&t.headId===head.id)
		const link=r.links.headStem[index]
		const before={stem:{...stem},head:{...head},link,index,signals:[],records:[]}
		for(const [i,t] of r.signals.entries()){
			if(t.heads?.length!==1||t.heads[0]!==head.id||t.stems?.length!==1||t.stems[0]!==stem.id)continue
			if(!['tijă-curată-gol','cap-prin-gol','punct-ambiguu'].includes(t.kind))continue
			before.signals.push({i,t})
			r.signals[i]=t.kind==='punct-ambiguu'?{...t,stems:[],hypothesis:true}:
				{kind:'cap-fără-tijă-confirmată',heads:[head.id],stems:[],hypothesis:true}
		}
		const m=ctx.g.masses[c.mass]
		const id=1+Math.max(...r.heads.map(h=>h.id),...(r.ownershipConflicts||[]).map(t=>t.head))
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		const size=[extent(m.runs.flatMap(([,a,b])=>[a,b])),extent(m.runs.map(([y])=>y))]
		r.heads.push({id,x:m.x,y:m.y,mass:m.id,size,staff:stem.staff,stems:[stem.id],duration:null,
			alternatives:[{fill:'unresolved'}],hypothesis:true})
		for(const [i,t] of r.unexplained.entries()){
			const mass=t.kind==='masă'&&t.id===m.id
			if(!mass&&!(t.kind==='trăsătură'&&t.edges?.some(k=>c.arms.includes(k))))continue
			before.records.push([i,structuredClone(t)])
			t.touches.heads.push(id)
			if(mass)t.class='cap-candidat'
			else if(t.id===c.ledger)Object.assign(t,{class:'linie-suplimentară',ledgerHeads:[id],staves:[stem.staff],hypothesis:true})
		}
		Object.assign(head,{stems:[],duration:null,hypothesis:true,staffAmbiguous:true})
		Object.assign(stem,{heads:[id],headPoint:stem.freePoint,freePoint:stem.headPoint,
			dir:({sus:'jos',jos:'sus'})[stem.dir]??null,hypothesis:true})
		r.links.headStem[index]={headId:id,stemId:stem.id,contact:'detached',hypothesis:true}
		r.signals.push({kind:'cap-dincolo-de-portativ',stems:[stem.id],heads:[id,head.id],proof:c,before,hypothesis:true,
			items:[{kind:'masă',id:c.mass}],note:'Cap candidat pe o linie suplimentară. Legătura peste gol, duratele și portativul celuilalt cap rămân nedecise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
