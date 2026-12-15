'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {chords}=require('./bar-chords')
const {dots}=require('./chord-dots')
const dir='data/int-results/integral-bar-chords'
fs.mkdirSync(dir,{recursive:true})

function withdraw(r,c,owner){
	const bars=r.barlines.filter(b=>b.staves.includes(c.staff)).sort((a,b)=>a.U-b.U)
	const slot=bars.findIndex(b=>b.id===c.bar)
	const prior={bar:bars[slot],index:r.barlines.indexOf(bars[slot]),records:[]}
	r.barlines.splice(prior.index,1)
	const omit=a=>a.filter(i=>i!==c.bar)
	for(const key of ['groups','signals','residual','disagree','unexplained']){
		for(const [i,t] of r[key].entries()){
			const measures=t.measures?.filter(m=>m.bars.includes(c.bar)||m.crosses?.includes(c.bar))||[]
			const linked=t.touches?.barlines?.includes(c.bar)
			const units=key==='signals'?t.bars?.filter(v=>v.bars?.includes(c.bar))||[]:[]
			const group=key==='groups'&&t.bars.includes(c.bar)
			if(!group&&!linked&&!units.length&&!measures.length)continue
			prior.records.push({key,i,value:structuredClone(t)})
			if(group)t.bars=omit(t.bars)
			if(linked){
				t.touches.barlines=omit(t.touches.barlines)
				t.touches.stems=[...new Set([...t.touches.stems,owner])]
			}
			for(const a of units){
				a.bars=omit(a.bars)
				a.units=a.units.map(omit).filter(u=>u.length)
			}
			for(const m of measures){
				if(m.bars[0]===c.bar)m.bars[0]=bars[slot-1]?.id??null
				if(m.bars[1]===c.bar)m.bars[1]=bars[slot+1]?.id??null
				if(m.crosses)m.crosses=omit(m.crosses)
			}
		}
	}
	return prior
}
for(const page of pages){
	const base='data/int-results/integral-through-row/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const changes=chords(ctx,im)
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		let stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		let head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const prior=withdraw(r,c,stem)
		const members=[],added=[]
		for(const p of c.parts){
			const {x:x1,y:y1}=g.nodes[p.start],{x:x2,y:y2}=g.nodes[p.end]
			const s={id:stem++,lineId:p.line,lineIds:[p.line],staff:c.staff,x1,y1,x2,y2,
				headPoint:[x2,y2],freePoint:[x1,y1],heads:[],beams:[],beamCount:0,alternatives:[],hypothesis:true}
			r.stems.push(s)
			members.push(s.id)
			for(const branch of p.heads){
				const pts=ctx.raw.get(branch.line).points,[x,y]=pts[Math.floor(pts.length/2)]
				r.heads.push({id:head,x,y,lineId:branch.line,staff:c.staff,stems:[s.id],size:[0,0],
					duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
				s.heads.push(head)
				r.links.headStem.push({stemId:s.id,headId:head,contact:'branch',hypothesis:true})
				added.push({head:head++,stem:s.id,line:branch.line})
			}
		}
		for(const line of [c.beam,c.hook.line]){
			const id=1+Math.max(0,...r.beams.map(b=>b.id))
			const stems=line===c.beam?members:members.filter((_,i)=>c.parts[i].line===c.hook.owner)
			const pts=ctx.raw.get(line).points,[x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			r.beams.push({id,lineId:line,lineIds:[line],x1,y1,x2,y2,stems,hypothesis:true})
			for(const stemId of stems){
				const s=r.stems.find(s=>s.id===stemId)
				s.beams.push(id)
				s.beamCount=s.beams.length
				r.links.beamStem.push({stemId,beamId:id,hypothesis:true})
			}
		}
		r.beamGroups.push(members)
		r.signals.push({kind:'grindă-ambiguă',heads:added.map(t=>t.head),stems:members,proof:c,prior,added,
			hypothesis:true,note:'O bară candidată poate fi tija unui acord. Limitele măsurilor și duratele rămân condiționate de interpretare.'})
	}
	for(const d of dots(index(input),im)){
		const heads=d.links.map(t=>t.head)
		const prior=r.heads.filter(h=>heads.includes(h.id)).map(h=>({head:h.id,duration:h.duration}))
		for(const h of r.heads)if(heads.includes(h.id))h.duration=null
		r.signals.push({kind:'punct-ambiguu',heads,stems:[d.stem],dots:1,items:d.links.map(t=>({kind:'masă',id:t.mass})),
			readings:['fără punct','un punct per cap'],proof:d,prior,hypothesis:true,
			note:'Câte o masă izolată în dreptul fiecărui cap al acordului. Funcția ritmică rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
