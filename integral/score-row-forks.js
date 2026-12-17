'use strict'
const {forks}=require('./pen-row-forks')
const {timing}=require('./score-empty-rest')
function readings(unit,events,targets){
	const results=[]
	function visit(k,t,seq){
		if(k===events.length){
			results.push({events:seq,total:String(t),compatible:targets===null?null:targets.includes(String(t))})
			return
		}
		const e=events[k]
		for(const value of e.kind==='rest'?[1n]:[1n,2n]){
			const ticks=value*BigInt(unit)
			visit(k+1,t+ticks,[...seq,{...e,onset:String(t),ticks:String(ticks)}])
		}
	}
	visit(0,0n,[])
	return results
}
function review(input,im,m,model,prior){
	const {relations:r,res:{graph:g}}=input
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const xy=v=>[g.nodes[v].x,g.nodes[v].y]
	const slots=prior.emptyRest.intervals
	const used=new Set(prior.singleEvent.groups.flat().map(t=>t.index))
	const proposals=[]
	for(const q of forks(input,im,slots)){
		const index=slots.findIndex(s=>s.staff===q.staff&&s.bars.join()===q.bars.join())
		const slot=slots[index]
		if(used.has(index)||slot.open.length||slot.evidence||q.pairs.length!==1||q.rests.length>1)continue
		const pair=q.pairs[0],parts=pair.notes.map((n,i)=>({kind:'note',index:i,sites:[n.root]}))
		if(q.rests.length)parts.push({kind:'rest',index:0,sites:q.rests[0].nodes})
		const bounds=q.bars.map(i=>r.barlines.find(t=>t.id===i).U)
		const events=parts.map(({sites,...e})=>{
			const u=sites.map(v=>U(xy(v)))
			return {...e,lo:Math.min(...u),hi:Math.max(...u)}
		}).sort((a,b)=>a.lo-b.lo)
		if(events.some((e,k)=>e.lo<=(k?events[k-1].hi:bounds[0])||e.hi>=bounds[1]))continue
		const request=timing(slot,model,prior.ownerJoin.groups)
		proposals.push({index,...q,request,options:readings(m.unit,events,request.targets)})
	}
	return {conditional:true,reconstructed:false,unassigned:true,
		assumptions:['complete-single-voice','undotted-unflagged-notes','fork-as-quarter-rest','synchronized-peers'],proposals}
}
// Project a single, explicitly selected hypothesis. Never alter the parent graph.
function project(input,q){
	const {relations:r,res:{graph:g}}=input
	const heads=r.heads.slice(),stems=r.stems.slice(),headStem=r.links.headStem.slice()
	for(const n of q.pairs[0].notes){
		const headId=1+Math.max(-1,...heads.map(t=>t.id)),stemId=1+Math.max(-1,...stems.map(t=>t.id)),[x,y]=n.head
		const a=g.nodes[n.root],b=g.nodes[n.end]
		heads.push({id:headId,staff:q.staff,x,y,size:[0,0],hollow:null,duration:null,stems:[stemId],
			alternatives:[{fill:true}],hypothesis:true,source:'pen-row-forks'})
		stems.push({id:stemId,staff:q.staff,x1:a.x,y1:a.y,x2:b.x,y2:b.y,lineIds:[],heads:[headId],beams:[],beamCount:0,
			headPoint:[a.x,a.y],freePoint:[b.x,b.y],hypothesis:true,source:'pen-row-forks'})
		headStem.push({headId,stemId,hypothesis:true})
	}
	return {...input,relations:{...r,heads,stems,links:{...r.links,headStem}}}
}
module.exports={review,readings,project}
