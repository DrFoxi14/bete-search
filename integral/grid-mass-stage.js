'use strict'
const {index}=require('./cross-index')
const {attach}=require('./grid-mass')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	const added=[]
	for(const c of detect(ctx,im)){
		const {stem,head,proof}=c,before={}
		const save=(field,test,remove=false)=>{
			const list=r.links[field]||r[field]
			const entries=[...list.entries()].filter(([,t])=>test(t))
			before[field]={entries:structuredClone(entries),remove}
			if(remove)for(const [i] of entries.slice().reverse())list.splice(i,1)
			return entries.map(([,t])=>t)
		}
		save('heads',h=>h.id===head,true)
		save('stems',s=>s.id===stem,true)
		save('headStem',t=>t.stemId===stem,true)
		save('beamStem',t=>t.stemId===stem,true)
		save('signals',t=>t.stems?.includes(stem)||t.heads?.includes(head),true)
		const beams=save('beams',t=>t.stems.includes(stem))
		for(const t of beams){
			t.stems=t.stems.filter(i=>i!==stem)
			t.hypothesis=true
		}
		const groups=save('beamGroups',q=>q.includes(stem))
		for(const q of groups)q.splice(q.indexOf(stem),1)
		for(const key of ['unexplained','residual']){
			const touched=save(key,t=>t.touches?.heads?.includes(head)||t.touches?.stems?.includes(stem)||t.stemContacts?.some(z=>z.stem===stem))
			for(const t of touched){
				if(t.touches){
					t.touches.heads=t.touches.heads.filter(i=>i!==head)
					t.touches.stems=t.touches.stems.filter(i=>i!==stem)
				}
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>z.stem!==stem)
			}
		}
		const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
		const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>proof.rim.includes(i))).map(t=>t.id)
		const mark={id,kind:'diez',staff:c.staff,edges:proof.rim,masses:[proof.mass],strokes,hypothesis:true,
			note:'Circuit închis prin masa comună. Apartenența la armură sau la o notă rămâne condiționată.'}
		added.push(mark)
		r.symbols.push(mark)
		r.signals.push({kind:beams.length?'grindă-ambiguă':'atribuire-ambiguă',stems:groups.flat(),beams:beams.map(t=>t.id),
			symbol:id,before,proof:c,hypothesis:true,note:'Interpretarea ca notă este păstrată în istoric. Nicio durată nouă.'})
	}
	if(added.length)r.links.accidentalHead.push(...attach(ctx,added))
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('grid-mass',advance)
