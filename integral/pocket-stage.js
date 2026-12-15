'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {bridges}=require('./pocket-contact')
const dir='data/int-results/integral-pocket'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-key/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=bridges(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const i=r.heads.findIndex(h=>h.id===c.head),j=r.stems.findIndex(s=>s.id===c.stem)
		const k=r.links.headStem.findIndex(a=>a.headId===c.head&&a.stemId===c.stem)
		const prior={head:r.heads[i],stem:r.stems[j],link:r.links.headStem[k],signals:[],contacts:[]}
		const {staff}=prior.stem
		const e=g.edges.find(e=>e.id===c.end)
		const pts=e.a===c.root?e.points:e.points.slice().reverse()
		const [x,y]=pts[Math.floor(pts.length/2)]
		const {x:x1,y:y1}=g.nodes[c.root],{x:x2,y:y2}=g.nodes[c.start]
		r.heads[i]={id:c.head,staff,x,y,lineId:c.witness,stems:[c.stem],size:[0,0],duration:null,
			hypothesis:true,alternatives:[{fill:'unresolved'}]}
		r.stems[j]={id:c.stem,staff,lineId:c.line,lineIds:[c.line],heads:[c.head],x1,y1,x2,y2,
			headPoint:[x1,y1],freePoint:[x2,y2],beams:[],beamCount:0,alternatives:[],hypothesis:true}
		r.links.headStem[k]={headId:c.head,stemId:c.stem,contact:'terminal',hypothesis:true}
		for(const a of r.disagree.filter(a=>a.touches?.heads?.includes(c.head))){
			prior.contacts.push({id:a.id,touches:structuredClone(a.touches)})
			a.touches.heads=a.touches.heads.filter(id=>id!==c.head)
			a.touches.masses=[...new Set([...a.touches.masses,c.mass])]
		}
		r.signals=r.signals.filter((a,index)=>{
			if(!a.heads?.includes(c.head))return true
			prior.signals.push({index,a})
			return false
		})
		const members=[...new Set(c.bars.flatMap(b=>b.stems))].sort((a,b)=>a-b)
		prior.durations=[]
		for(const id of members){
			for(const head of r.stems.find(s=>s.id===id).heads){
				const h=r.heads.find(h=>h.id===head)
				prior.durations.push({head,duration:h.duration})
				h.duration=null
			}
		}
		for(const b of c.bars){
			const id=1+Math.max(0,...r.beams.map(t=>t.id))
			const line=ctx.raw.get(b.line),[x1,y1]=line.points[0],[x2,y2]=line.points.at(-1)
			r.beams.push({id,lineId:b.line,lineIds:[b.line],stems:b.stems,x1,y1,x2,y2,hypothesis:true})
			for(const stemId of b.stems){
				const s=r.stems.find(s=>s.id===stemId)
				s.beams.push(id)
				s.beamCount=s.beams.length
				r.links.beamStem.push({stemId,beamId:id,hypothesis:true})
			}
		}
		r.beamGroups.push(members)
		r.signals.push({kind:'grindă-ambiguă',heads:[c.head],stems:members,proof:c,prior,hypothesis:true,
			note:'Contactul de margine rămâne neatribuit. Numărul de grinzi este condiționat de segmentare.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
