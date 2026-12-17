'use strict'
const {candidates}=require('./pen-gap-chord')
const {resolve}=require('./score-system')
function project(base,trial,im){
	const r=base.relations,heads=r.heads.slice(),stems=r.stems.slice(),headStem=r.links.headStem.slice()
	const unexplained=r.unexplained.slice()
	for(const q of trial.claims){
		const i=heads.findIndex(t=>t.id===q.outer),j=stems.findIndex(t=>t.id===q.stem)
		const k=headStem.findIndex(t=>t.stemId===q.stem&&t.headId===q.outer)
		const h=heads[i],s=stems[j]
		if(k<0||h?.staff!==q.original||s?.heads.length!==1||s.heads[0]!==q.outer||heads.some(t=>t.id===q.inner))
			throw Error('Stale interstaff chord')
		const shared={staff:q.staff,hypothesis:true,pos:null,duration:null}
		heads[i]={...h,...shared,u:null,v:null}
		heads.push({...shared,id:q.inner,x:q.x,y:q.y,stems:[s.id],size:[0,0],alternatives:[{fill:'unresolved'}],source:'pen-gap-chord'})
		stems[j]={...s,heads:[q.outer,q.inner],staff:q.staff,hypothesis:true,u:null,vTop:null,vBottom:null}
		headStem[k]={...headStem[k],pos:null,v:null,hypothesis:true}
		headStem.push({stemId:s.id,headId:q.inner,hypothesis:true,contact:'ledger-chain'})
		for(const [id,t] of unexplained.entries()){
			if(t.kind==='masă'&&t.id===q.mass)unexplained[id]={...t,hypothesis:true,claimedHead:q.inner}
			if(t.kind!=='trăsătură')continue
			const arm=q.arms.some(a=>a.id===t.id)
			if(!arm&&!t.ledgerHeads?.includes(h.id))continue
			const ledgerHeads=arm||t.id===q.ledger?[h.id,q.inner]:t.ledgerHeads
			unexplained[id]={...t,class:'linie-suplimentară',ledgerHeads,staves:[q.staff],measures:[],hypothesis:true}
		}
	}
	const graph={...base,relations:{...r,heads,stems,links:{...r.links,headStem},unexplained}}
	return im?require('./score-staff-chain-ink').render(graph,trial,im):graph
}
function review(input,im,ledgers){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im,ledgers),
		assumptions:['shared-stem-across-ledgers','ledger-stack-belongs-to-adjacent-staff']}
	if(!trial.claims.length)return trial
	let next=1+Math.max(...input.relations.heads.map(h=>h.id))
	for(const q of trial.claims){
		q.inner=next++
		q.lines=[{arms:q.arms,heads:[q.outer,q.inner]}]
	}
	const model=resolve(project(input,trial,im),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		q.duration=null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>String(v.choices[i].ticks))
		q.conflicts=model.open.filter(t=>t.ref===q.stem&&t.staff===q.staff)
	}
	return trial
}
module.exports={review,project}
