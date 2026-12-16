'use strict'
function retire(r,p){
	const hasHead=i=>p.heads.includes(i),hasStem=i=>p.stems.includes(i)
	const heads=r.heads.filter(h=>hasHead(h.id)),stems=r.stems.filter(s=>hasStem(s.id))
	const signals=r.signals.filter(t=>t.stems?.some(hasStem)||t.heads?.some(hasHead))
	const links=r.links.headStem.filter(t=>hasHead(t.headId)||hasStem(t.stemId))
	const prior=structuredClone({heads,stems,links,signals,touched:[]})
	r.heads=r.heads.filter(h=>!hasHead(h.id))
	r.stems=r.stems.filter(s=>!hasStem(s.id))
	r.links.headStem=r.links.headStem.filter(t=>!links.includes(t))
	r.signals=r.signals.filter(t=>!signals.includes(t))
	for(const key of ['unexplained','residual','disagree'])for(const [i,t] of (r[key]||[]).entries()){
		if(!t.touches?.heads?.some(hasHead)&&!t.touches?.stems?.some(hasStem)&&!t.stemContacts?.some(z=>hasStem(z.stem)))continue
		prior.touched.push({key,i,item:structuredClone(t)})
		if(t.touches){
			t.touches.heads=t.touches.heads.filter(j=>!hasHead(j))
			t.touches.stems=t.touches.stems.filter(j=>!hasStem(j))
		}
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>!hasStem(z.stem))
	}
	return prior
}
module.exports={retire}
