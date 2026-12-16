'use strict'
const {index}=require('./cross-index')
const {signs}=require('./accidental-cycle')
const {associate}=require('./accidental-order')
const {adjacentHeads}=require('./grid-pair')
function project(ctx,im,changes){
	const r=structuredClone(ctx.r),updated={...ctx,r},added=[]
	for(const c of changes){
		const {heads,stems,beam}=c,before={}
		const touches=(xs,ids)=>xs?.some(i=>ids.includes(i))
		const save=(field,test,remove=true)=>{
			const list=r.links[field]||r[field]
			const entries=[...list.entries()].filter(([,t])=>test(t))
			before[field]={entries:structuredClone(entries),remove}
			if(remove)for(const [i] of entries.slice().reverse())list.splice(i,1)
			return entries.map(([,t])=>t)
		}
		save('heads',t=>heads.includes(t.id))
		save('stems',t=>stems.includes(t.id))
		save('beams',t=>t.id===beam)
		save('beamGroups',t=>touches(t,stems))
		save('headStem',t=>stems.includes(t.stemId))
		save('beamStem',t=>t.beamId===beam)
		const depends=t=>touches(t.stems,stems)||touches(t.heads,heads)
		save('signals',t=>depends(t)||touches(t.near,stems),false)
		before.signals.remove=true
		// Crossing records explicitly account for surviving neighbours.
		// The earlier closed group format omits an empty list.
		if(c.internal)before.signals.kept=[]
		for(const [i,t] of before.signals.entries.slice().reverse()){
			const near=t.near?.filter(id=>!stems.includes(id))
			if(!depends(t)&&(t.stems?.length||near?.length)){
				r.signals[i].near=near
				before.signals.kept??=[]
				before.signals.kept.push(i)
			}else r.signals.splice(i,1)
		}
		for(const field of ['unexplained','residual','disagree']){
			const affected=save(field,t=>touches(t.touches?.heads,heads)||touches(t.touches?.stems,stems)||
				t.touches?.beams?.includes(beam)||t.stemContacts?.some(z=>stems.includes(z.stem)),false)
			for(const t of affected){
				if(t.touches){
					t.touches.heads=t.touches.heads.filter(i=>!heads.includes(i))
					t.touches.stems=t.touches.stems.filter(i=>!stems.includes(i))
					t.touches.beams=t.touches.beams.filter(i=>i!==beam)
				}
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>!stems.includes(z.stem))
			}
		}
		const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),edges=[...c.rim,...c.arms,...(c.internal||[])]
		const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>edges.includes(i))).map(t=>t.id)
		const mark={id,kind:'diez',staff:c.staff,edges,masses:c.masses,strokes,hypothesis:true,
			note:'Două trasee traversează circuitul comun. Funcția muzicală rămâne deschisă.'}
		r.symbols.push(mark)
		added.push(mark)
		const affected=save('accidentalHead',t=>touches(t.prior,stems),false)
		if(affected.length){
			const links=associate(updated,signs(updated,im))
			for(const t of affected){
				const next=links.find(z=>z.symbol===t.symbol&&z.head===t.head)
				if(!next)return ctx.r
				r.links.accidentalHead[r.links.accidentalHead.indexOf(t)]=next
			}
		}
		r.signals.push({kind:'atribuire-ambiguă',symbol:id,proof:c,before,hypothesis:true,
			note:'Grupul anterior este arhivat. Fără durată sau înălțime afirmată.'})
	}
	r.links.accidentalHead.push(...adjacentHeads(updated,im,added))
	return r
}
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),changes=detect(ctx,im)
	if(changes.length)input.relations=project(ctx,im,changes)
}
module.exports={advance,project}
if(require.main===module)require('./page-stage-cli').run('grid-pair',advance)
