'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const terminal=step==='terminal'
	const shaft=step==='shaft'
	const {branches}=require(terminal?'./terminal':shaft?'./shaft-branches':'./chord-branches')
	const ctx=index(input)
	const {r,g,raw}=ctx
	const changes=branches(ctx,im)
	for(const c of changes){
		const s=r.stems.find(t=>t.id===c.stem),fork=!terminal&&g.nodes[c.proof.fork]
		const previous=r.signals.filter(t=>t.kind==='tijă-din-punte'&&t.head==='fără'&&t.stems?.includes(s.id))
		c.previous=structuredClone({stem:s,signals:previous})
		r.signals=r.signals.filter(t=>!previous.includes(t))
		if(!terminal){
			if(c.proof.extension!==undefined)s.lineIds.push(c.proof.extension)
			s.headPoint=[fork.x,fork.y]
			Object.assign(s,{x1:fork.x,y1:fork.y,x2:s.freePoint[0],y2:s.freePoint[1]})
			for(const key of ['vTop','vBottom','u','length'])delete s[key]
		}
		s.hypothesis=true
		for(const a of c.additions){
			const carrier=r.stems.find(t=>t.id===a.stem)
			const pts=raw.get(a.line).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const id=1+Math.max(-1,...r.heads.map(h=>h.id))
			r.heads.push({id,x,y,staff:carrier.staff,stems:[a.stem],lineId:a.line,size:[0,0],
				alternatives:[{fill:'unresolved'}],hypothesis:true,duration:null})
			carrier.heads.push(id)
			r.links.headStem.push({stemId:a.stem,headId:id,contact:'branch',hypothesis:true})
			a.head=id
		}
		const stems=r.beams.find(b=>b.id===c.beam).stems
		c.previous.durations=[]
		for(const h of r.heads)if(h.stems.some(i=>stems.includes(i))&&(terminal||h.duration!=null)){
			if(h.duration!=null)c.previous.durations.push({head:h.id,duration:h.duration})
			h.duration=null
		}
		r.signals.push({kind:terminal?'ramură-terminală':'ramuri-acord',stems,heads:c.additions.map(a=>a.head),hypothesis:true})
	}
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('branches',advance)
