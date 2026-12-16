'use strict'
const {index}=require('./cross-index')
const {rings}=require('./return-ring')
function advance(input,im){
	const ctx=index(input),{r,g,raw}=ctx
	const changes=rings(ctx,im)
	for(const c of changes){
		const conflicts=r.ownershipConflicts
		c.head=1+Math.max(...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		c.stem=1+Math.max(...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const pts=raw.get(c.witness).points
		const [x,y]=pts[Math.floor(pts.length/2)]
		const {x:x1,y:y1}=g.nodes[c.root],{x:x2,y:y2}=g.nodes[c.tip]
		r.heads.push({id:c.head,x,y,lineId:c.witness,staff:c.staff,stems:[c.stem],size:[0,0],
			alternatives:[{fill:'unresolved'}],hypothesis:true,duration:null})
		r.stems.push({id:c.stem,lineId:c.line,lineIds:[c.line],staff:c.staff,heads:[c.head],
			x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],beams:[],beamCount:0,alternatives:[],hypothesis:true})
		r.links.headStem.push({stemId:c.stem,headId:c.head,contact:'ring',hypothesis:true})
		r.signals.push({kind:'contur-ambiguu',heads:[c.head],stems:[c.stem],faces:[c.face],
			conflict:c.conflict,hypothesis:true})
		const claimed=new Set([...c.loop,c.chord,...c.route])
		c.prior=[]
		for(const u of r.unexplained)if(u.edges?.some(i=>claimed.has(i))){
			c.prior.push(structuredClone(u))
			u.edges=u.edges.filter(i=>!claimed.has(i))
		}
		r.unexplained=r.unexplained.filter(u=>!c.prior.some(t=>t.id===u.id&&t.kind===u.kind)||u.edges.length)
	}
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('return',advance)
