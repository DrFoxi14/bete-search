'use strict'
function advance(input,im,step,sweep){
	const {relations:r,res}=input
	const changes=require('./terminals').apply(input,im,sweep)
	for(const z of require('./span')(input,im)){
		const s=r.stems.find(t=>t.id===z.id)
		const [[x1,y1],[x2,y2]]=z.to
		Object.assign(s,{x1,y1,x2,y2})
		changes.push(z)
	}
	for(const z of [...require('./join')(input,im),...require('./connectors')(input)]){
		const s=r.stems.find(t=>t.id===z.id)
		const head=1+Math.max(...r.heads.map(h=>h.id))
		const [x,y]=z.xy
		r.heads.push({id:head,x,y,size:[0,0],staff:s.staff,stems:[s.id],alternatives:[{fill:'unresolved'}],hypothesis:true})
		r.links.headStem.push({stemId:s.id,headId:head,hypothesis:true})
		s.heads.push(head)
		changes.push({...z,head})
	}
	for(const z of require('./orphans')(input,im)){
		const l=res.lines.find(l=>l.id===z.line)
		if(z.conflicts.length){
			changes.push({...z,pending:true})
			continue
		}
		const id=1+Math.max(...r.stems.map(s=>s.id)),head=1+Math.max(...r.heads.map(h=>h.id))
		const [x,y]=z.xy
		r.heads.push({id:head,x,y,size:[0,0],staff:z.staff,stems:[id],alternatives:[{fill:'unresolved'}],hypothesis:true})
		r.links.headStem.push({stemId:id,headId:head,hypothesis:true})
		r.stems.push({id,lineId:l.id,lineIds:[l.id],staff:z.staff,heads:[head],beams:[],beamCount:0,alternatives:[],hypothesis:true,...l.seg})
		changes.push({...z,id,head})
	}
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('pairs',advance)
