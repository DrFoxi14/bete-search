'use strict'
const {profile}=require('./page-writing-profile')
const {resolve}=require('./score-system')
// Keep this projection separate from the published score. The zero-time
// alternative means the proposed rest need not be a musical event.
function project(input,im){
	const proof=profile(input,im),r=input.relations
	const symbols=r.symbols.slice(),added=[]
	let id=1+Math.max(-1,...symbols.map(t=>t.id))
	for(const q of proof.claims){
		if(!['pauză-optime','pauză-pătrime','pauză-doime','pauză-șaisprezecime'].includes(q.kind))continue
		const t={id:id++,staff:q.staff,kind:q.kind,edges:q.edges,masses:[],strokes:[],
			hypothesis:true,duration:null,source:'page-writing-profile',proof:q}
		symbols.push(t)
		added.push(t)
	}
	return {added,input:{...input,relations:{...r,symbols}}}
}
function intervals(model,r,added){
	const {sums}=require('./score-feedback')
	return added.map(t=>{
		const id=model.vars.findIndex(v=>v.kind==='rest'&&v.ref===t.id)
		const event=model.vars[id]
		const bars=r.barlines.filter(b=>b.staves.includes(t.staff)&&Number.isFinite(b.U)).sort((a,b)=>a.U-b.U)
		const left=bars.filter(b=>b.U<event.lo).at(-1),right=bars.find(b=>b.U>event.hi)
		if(!left||!right||bars.indexOf(right)!==bars.indexOf(left)+1)return {id,reason:'open-bars'}
		const events=model.vars.flatMap((v,i)=>v.kind!=='beam'&&v.staff===t.staff&&v.hi>=left.U&&v.lo<=right.U?[i]:[])
		const boundary=events.filter(i=>model.vars[i].lo<=left.U||model.vars[i].hi>=right.U)
		const open=model.open.filter(q=>(q.staff==null||q.staff===t.staff)&&(!q.range||q.range[0]<=right.U&&q.range[1]>=left.U))
		const info={id,bars:[left.id,right.id],open,boundary,events}
		if(boundary.length)return {...info,reason:'boundary-contact'}
		const totals=reading=>[...sums(model,events,{id,reading}).keys()].map(String)
		return {...info,unit:String(model.unit),rest:totals('rest'),unassigned:totals('unassigned')}
	})
}
function prepared({graph,review},im){
	const base=require('./score-review-graph').project(graph,review,im)
	return project(base,im)
}
function fromPage(output,im){
	const trial=prepared(output,im)
	const model=resolve(trial.input,true,true)
	return {conditional:true,reconstructed:false,added:trial.added,model,intervals:intervals(model,trial.input.relations,trial.added)}
}
module.exports={project,prepared,fromPage}
