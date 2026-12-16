'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {shifts}=require('./ledger-shift')
const dir='data/int-results/integral-ledger-shift'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-ledger-stack/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	for(const c of shifts(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {head,stem,staff}=c,heads=[head],stems=[stem]
		const h=r.heads.findIndex(t=>t.id===head)
		const j=r.links.headStem.findIndex(t=>t.headId===head&&t.stemId===stem)
		const prior={head:r.heads[h],link:r.links.headStem[j]}
		const {x,y}=g.masses[c.mass]
		r.heads[h]={id:head,x,y,staff,stems,size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
		r.links.headStem[j]={headId:head,stemId:stem,contact:'detached',hypothesis:true}
		for(const edges of [[c.ledger],c.cross]){
			const es=g.edges.filter(e=>edges.includes(e.id))
			const pts=es.flatMap(e=>e.points),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
			const id=1+Math.max(0,...r.unexplained.map(t=>t.id))
			const sources=r.unexplained.filter(t=>t.edges?.some(e=>edges.includes(e))).map(t=>t.id)
			r.unexplained.push({id,edges,kind:'trăsătură',class:'linie-suplimentară',ledgerHeads:heads,hypothesis:true,
				lineIds:[...new Set(es.flatMap(e=>e.lineIds))],staves:[staff],measures:[],stemContacts:[],
				box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],
				touches:{heads:[],stems:[],beams:[],barlines:[],rows:[],strokes:sources,masses:[]}})
		}
		r.signals.push({kind:'cap-detașat',heads,stems,prior,proof:c,hypothesis:true,
			note:'Trăsătura izolată rămâne linie suplimentară. Masa cu ramuri opuse propune un cap separat. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
