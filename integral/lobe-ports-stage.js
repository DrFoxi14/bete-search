'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		const indirect=[]
		for(const {stem,head} of c.contacts){
			const s=r.stems.find(t=>t.id===stem),h=r.heads.find(t=>t.id===head)
			const index=r.links.headStem.findIndex(t=>t.stemId===stem&&t.headId!==head)
			indirect.push({index,link:r.links.headStem[index],stems:h.stems,heads:s.heads,stem,head})
			h.stems=[stem]
			s.heads=[head]
		}
		r.links.headStem=r.links.headStem.filter(t=>!indirect.some(u=>u.link===t))
		r.signals.push({kind:'contact-prin-alt-lob',stems:c.contacts.map(t=>t.stem),heads:c.contacts.map(t=>t.head),
			proof:c,indirect,hypothesis:true,note:'Contactele indirecte rămân posibile. Apartenența la voci este nedecisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('lobe-ports',advance)
