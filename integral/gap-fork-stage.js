'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('gap-fork')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const p of detect(ctx,im)){
		const s=r.stems.find(s=>s.id===p.stem),id=p.head
		const pts=p.mass!=null?require('./gap-mass').pixels(g.masses[p.mass]):p.body.flatMap(i=>g.edges.find(e=>e.id===i).points)
		const samples=[...new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))].sort((a,b)=>a-b)
		const xs=samples.map(i=>i%im.width),ys=samples.map(i=>Math.floor(i/im.width))
		const mean=a=>a.reduce((n,k)=>n+k,0)/a.length
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		const hi=r.heads.findIndex(h=>h.id===id)
		const li=r.links.headStem.findIndex(q=>q.headId===id&&q.stemId===s.id)
		const si=r.signals.findIndex(q=>q.kind==='cap-prin-gol'&&q.heads.includes(id))
		const records=r.unexplained.filter(u=>p.mass!=null?u.kind==='masă'&&u.id===p.mass:u.kind==='trăsătură'&&p.records.includes(u.id))
		const before={head:r.heads[hi],link:r.links.headStem[li],signal:r.signals[si],records:structuredClone(records)}
		r.heads[hi]={id,x:mean(xs),y:mean(ys),size:[extent(xs),extent(ys)],staff:s.staff,stems:[s.id],
			hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]}
		if(p.staffChoices){
			const i=r.signals.findIndex(q=>q.kind==='portativ-ambiguu'&&q.heads?.includes(id))
			const q=r.signals[i]
			before.staff=q
			r.heads[hi].staff=null
			r.heads[hi].staffChoices=p.staffChoices
			r.signals[i]={kind:q.kind,heads:q.heads,stems:q.stems,staves:q.staves,readings:q.readings,
				incidence:q.incidence,contactRow:p.level,hypothesis:true,
				note:'Contact fizic cu rândul. Portativul muzical și pozițiile rămân deschise după relocalizare.'}
		}
		r.links.headStem[li]={stemId:s.id,headId:id,contact:name,hypothesis:true}
		for(const u of records)if((p.mass!=null||u.edges.some(i=>p.body.includes(i)))&&!u.touches.heads.includes(id))u.touches.heads.push(id)
		const kind=p.neighbors?'masă-în-interval':p.level?'ramură-pe-portativ':p.mass!=null?'masă-între-fragmente':'ramură-pe-linie-suplimentară'
		const note=p.neighbors?'Masă pe rând între tijele vecine. Legătura peste gol este condițională.':p.level?'Ramură terminală pe rândul portativului.':p.mass!=null?'Contact pe aceeași masă între două fragmente de tijă.':'Ramură terminală pe linia suplimentară a tijei.'
		r.signals[si]={kind,heads:[id],stems:[s.id],before,proof:p,hypothesis:true,
			reservedLines:p.lines||[],note:note+' Candidatul separat se păstrează în istoric.'}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
