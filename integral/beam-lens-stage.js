'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {lenses}=require('./beam-lens')
const dir='data/int-results/integral-beam-lens'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-beam-fork/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	for(const c of lenses(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const first=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const {staff,peers,line}=c
		const [left,anchor,right]=peers.map(id=>r.stems.find(s=>s.id===id))
		const existing=r.heads.find(h=>h.id===anchor.heads[0])
		const prior=structuredClone({stems:[left,anchor,right],head:existing})
		const stems=[left.id,stem,anchor.id,right.id],heads=[first,first+1,existing.id,first+2]
		const [[x1,y1],[x2,y2]]=c.segment
		const middle={id:stem,staff,lineId:line,lineIds:[line],x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],heads:[],alternatives:[]}
		r.stems.push(middle)
		for(const [i,s] of [left,middle,anchor,right].entries()){
			s.beams=[]
			s.beamCount=c.bars.length
			s.hypothesis=true
			if(s===anchor){
				existing.duration=null
				existing.hypothesis=true
				continue
			}
			const {x,y}=s===middle?g.nodes[c.tip]:g.masses[c.masses[s===left?0:1]]
			const id=heads[i]
			r.heads.push({id,x,y,staff,stems:[s.id],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
			r.links.headStem.push({headId:id,stemId:s.id,contact:s===middle?'shared':'branch',hypothesis:true})
			s.heads.push(id)
			if(s!==middle){
				const end=g.nodes[c.ends[s===left?0:2]]
				s.freePoint=[end.x,end.y]
				s.headPoint=s.x1===end.x&&s.y1===end.y?[s.x2,s.y2]:[s.x1,s.y1]
			}
		}
		for(const bar of c.bars){
			const id=1+Math.max(0,...r.beams.map(b=>b.id))
			const pts=ctx.raw.get(bar.line).points,[x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			r.beams.push({id,lineId:bar.line,lineIds:[bar.line],edges:bar.edges,x1,y1,x2,y2,stems:[...stems],hypothesis:true})
			for(const s of [left,middle,anchor,right]){
				s.beams.push(id)
				r.links.beamStem.push({beamId:id,stemId:s.id,contact:s===middle||s===anchor?'joint':'bridge',hypothesis:true})
			}
		}
		r.beamGroups.push(stems)
		r.signals.push({kind:'grindă-ambiguă',heads,stems,prior,proof:c,hypothesis:true,
			note:'Două trasee distincte între aceleași joncțiuni. Atribuirea ramurilor terminale și duratele rămân ipoteze.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
