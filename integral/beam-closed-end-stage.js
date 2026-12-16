'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-closed-end')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const stems=c.members.map(i=>r.stems.find(s=>s.id===i)),s=stems[0]
		const heads=r.heads.filter(h=>h.stems.some(i=>c.members.includes(i)))
		const links=r.links.headStem.filter(t=>c.members.includes(t.stemId))
		const records=c.records.map(i=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===i))
		const retired=r.signals.filter(t=>t.kind==='umplere-ambiguă'&&t.heads?.includes(c.head)&&t.faces?.includes(c.face))
		const before=structuredClone({stems,heads,links,records,signals:retired.map(t=>[r.signals.indexOf(t),t])})
		r.signals=r.signals.filter(t=>!retired.includes(t))
		const id=1+Math.max(-1,...r.beams.map(t=>t.id)),beams=[id,id+1]
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		const h=r.heads.find(t=>t.id===c.head)
		r.heads[r.heads.indexOf(h)]={id:c.head,staff:s.staff,x:c.x,y:c.y,stems:[s.id],size:[0,0],duration:null,
			hypothesis:true,alternatives:[{fill:'unresolved'}]}
		const tip=s.freePoint
		s.freePoint=s.headPoint
		s.headPoint=tip
		s.dir=null
		for(const t of links){
			if(t.headId===c.head)r.links.headStem[r.links.headStem.indexOf(t)]={stemId:s.id,headId:c.head,contact:'detached',hypothesis:true}
			else if(r.signals.some(z=>z.kind==='cap-prin-gol'&&z.heads?.includes(t.headId)))Object.assign(t,{contact:'detached',hypothesis:true})
		}
		r.beamGroups.push(c.members)
		for(const [i,line] of c.lines.entries()){
			const b=beam(ctx.raw,beams[i],line,c.members)
			r.beams.push({...b,edges:c.tracks[i],open:i===0})
			for(const t of stems){
				t.beams.push(b.id)
				t.beamCount=t.beams.length
				t.hypothesis=true
				const contact=!i&&t===stems.at(-1)?'detached':t===s?'mass':'joint'
				r.links.beamStem.push({stemId:t.id,beamId:b.id,contact,hypothesis:true})
			}
		}
		for(const t of records){
			t.touches.heads=t.touches.heads.filter(i=>i!==c.head)
			if(t.id===c.stroke)t.touches.heads.push(c.head)
			if(t.id===c.ledger)Object.assign(t,{class:'linie-suplimentară',ledgerHeads:[c.head],hypothesis:true})
			for(const [i,track] of c.tracks.entries())if(t.edges.some(j=>track.includes(j)))t.touches.beams.push(beams[i])
			for(const z of t.stemContacts)if(z.stem===s.id)z.at='liber'
		}
		r.signals.push({kind:'grindă-ambiguă',heads:[c.head],stems:c.members,beams,hypothesis:true,proof:c,before,
			reservedLines:c.lines,items:[{kind:'masă',id:c.mass},...records.map(t=>({kind:t.kind,id:t.id}))],
			note:'Contur comun celor două grinzi. O extremitate rămâne separată de tijă. Capul opus este o ipoteză fără durată atribuită.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
