'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('chord-flag-ledger')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{g,r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const points=ids=>g.edges.filter(e=>ids.includes(e.id)).flatMap(e=>e.points)
	const box=ids=>{
		const pts=points(ids),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
		return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
	}
	for(const c of detect(ctx,im)){
		const {proof:p,stem,staff}=c
		const s=r.stems.find(t=>t.id===stem),before=structuredClone(s)
		const flag=r.signals[p.slot],id=1+Math.max(...r.heads.map(t=>t.id))
		const a=g.nodes[p.root],b=g.nodes[p.far],x=(a.x+b.x)/2,y=(a.y+b.y)/2
		const [l,t,z,d]=box(p.edges),size=[(z-l+1)/r.frame.S,(d-t+1)/r.frame.S]
		r.heads.push({id,x,y,staff,size,hollow:false,stems:[stem],hypothesis:true,alternatives:[],duration:null})
		s.heads.push(id)
		s.hypothesis=true
		s.branchContacts=[...(s.branchContacts||[]),{head:id,node:p.root}]
		r.links.headStem.push({stemId:stem,headId:id,hypothesis:true,contact:name})
		const ledger=1+Math.max(0,...r.unexplained.map(t=>t.id))
		r.unexplained.push({id:ledger,kind:'trăsătură',class:'linie-suplimentară',edges:p.ledger,ledgerHeads:[id],
			hypothesis:true,lineIds:[p.branchLine,p.ledgerLine],staves:[staff],measures:[],stemContacts:[],box:box(p.ledger),
			touches:{heads:[id],stems:[stem],beams:[],barlines:[],rows:[],strokes:flag.items.map(t=>t.id),masses:[]}})
		r.signals[p.slot]={kind:'cap-sau-steag',stems:[stem,p.peer],heads:[...flag.heads,id],flag,ledger,hypothesis:true,
			note:'Traseu comun între cap și linia suplimentară. Lectura cu steag rămâne posibilă. Durata nu este stabilită.'}
		r.signals.push({kind:'ramură-de-acord',heads:[id],stems:[stem],before,proof:c,hypothesis:true,ledger})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
