'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {withdraw}=require('./withdraw-bar')
const {prior,name,detect}=require('./beam-stages').select('shaft-chord-branches')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const conflicts=r.ownershipConflicts||[]
	let stem=Math.max(-1,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
	let head=Math.max(-1,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
	for(const proof of detect(ctx,im)){
		const {line,staff}=proof
		const before=withdraw(r,proof,++stem)
		// Withdrawing a proposed boundary can invalidate the premise
		// of a mismatch without proving any alignment.
		for(const {key,i} of before.records){
			if(key!=='signals')continue
			const t=r.signals[i]
			if(t.kind!=='coloane-nealiniate'||t.reason!=='număr-diferit'||!t.bars?.every(a=>Array.isArray(a.units)))continue
			if(new Set(t.bars.map(a=>a.units.length)).size!==1)continue
			t.kind='limite-contestate'
			t.reason='bară-sau-acord'
			t.hypothesis=true
			t.note='Numărul limitelor depinde de lectura de acord. Alinierea măsurilor rămâne deschisă.'
		}
		before.columns=[...r.columns.entries()].filter(([,t])=>proof.columns.includes(t.id))
		r.columns=r.columns.filter(t=>!proof.columns.includes(t.id))
		const {x1,y1,x2,y2,thickness}=before.bar
		const s={id:stem,lineId:line,lineIds:[line],staff,x1,y1,x2,y2,thickness,heads:[],beams:[],
			beamCount:0,alternatives:[],hypothesis:true}
		r.stems.push(s)
		const records=new Set()
		for(const arm of proof.heads){
			const pts=ctx.raw.get(arm.line).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			r.heads.push({id:++head,lineId:arm.line,x,y,staff,stems:[stem],size:[0,0],
				hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
			s.heads.push(head)
			r.links.headStem.push({stemId:stem,headId:head,contact:'branch',hypothesis:true})
			for(const id of arm.records){
				const i=r.unexplained.findIndex(t=>t.kind==='trăsătură'&&t.id===id)
				const u=r.unexplained[i]
				if(!records.has(i)&&!before.records.some(t=>t.key==='unexplained'&&t.i===i))
					before.records.push({key:'unexplained',i,value:structuredClone(u)})
				records.add(i)
				u.touches.heads.push(head)
			}
		}
		r.signals.push({kind:'bară-sau-acord',hypothesis:true,heads:[...s.heads],stems:[stem],
			proof,before,reservedLines:proof.heads.flatMap(h=>h.relay==null?[h.line]:[h.line,h.relay]),
			note:'Ramuri cu vârfuri libere pe o posibilă tijă comună. Lectura de bară este păstrată. Măsurile și duratele sunt deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
