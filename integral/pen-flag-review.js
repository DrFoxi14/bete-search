'use strict'
const detour=require('./pen-flag-detour'),port=require('./pen-flag-return-port')
function candidates(input,im){
	const all=[...detour.candidates(input,im),...port.candidates(input,im)]
	return all.filter(p=>all.every(t=>p===t||p.stem!==t.stem&&!p.strokes.some(i=>t.strokes.includes(i))))
}
function apply({relations:r},p){
	const h=r.heads.find(q=>q.id===p.head)
	if(p.contact==='nested'){
		const inner=r.signals.find(t=>t.kind==='steag-ambiguu'&&t.stems.includes(p.stem))
		inner.priorLevel=inner.flags
		inner.flags=2
		inner.levelProof=p
		inner.readings=['fără steag','1 steag','2 steaguri']
	}
	r.signals.push({kind:'steag-ambiguu',source:'pen-flag-review',flags:1,heads:[p.head],stems:[p.stem],proof:p,
		items:p.strokes.map(id=>({kind:'trăsătură',id})),readings:['fără steag','1 steag'],hypothesis:true,priorDuration:h.duration})
	h.duration=null
}
module.exports={candidates,apply}
