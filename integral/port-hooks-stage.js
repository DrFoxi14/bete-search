'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('port-hooks')
const notes={
	'row-spur-hooks':'Traseu pe rând de la tijă până la o continuare spre tija vecină. Rândul singur rămâne posibil.',
	'row-loop-hooks':'Două circuite pe același rând cu ramuri distincte la tije diferite. Proprietatea muzicală rămâne deschisă.',
	'terminal-arm-hooks':'Ramură la ultima joncțiune a tijei. Contactul local nu stabilește toate grinzile grupului.',
	'open-fork-hooks':'Ramura are două vârfuri libere. Puntea principală nu are un traseu confirmat în schelet.',
	'split-tip-hooks':'Ramura are două vârfuri libere. Rândul continuă spre tija vecină. Ambele numărători rămân posibile.',
	'row-fork-hooks':'Trăsătura se desparte de rândul care ajunge la tija vecină.',
	'shaft-end-hooks':'Ramură terminală pe tijă înaintea grinzii comune. Umplerea se verifică separat.',
	'rim-hooks':'Două contacte independente pe marginile rândului ajung la aceeași tijă.',
	'port-hooks':'Ramură terminală pe masa comună tijei, grinzii și rândului.',
	'circuit-hooks':'Ramură terminală pe un rând cu traseu independent între tije.',
	'return-hooks':'Ramură care întâlnește rândul între două tije.',
	'paired-cycle-hooks':'Ramură comună circuitelor prin rând și prin grinda principală.'
}
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const p of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const s=r.stems.find(s=>s.id===p.stem),id=1+Math.max(...r.beams.map(b=>b.id))
		const heads=r.heads.filter(h=>s.heads.includes(h.id))
		const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&p.records.includes(u.id))
		const before=structuredClone({stem:s,heads,records})
		r.beams.push({...beam(ctx.raw,id,p.line,[s.id]),edges:p.body,strokes:p.records})
		r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:p.carrier!=null?'rim':p.mass!=null&&name!=='circuit-hooks'?'mass':'joint'})
		if(p.normalizePeer){
			const peer=r.stems.find(v=>v.id===p.peer)
			const peerHeads=r.heads.filter(h=>peer.heads.includes(h.id))
			Object.assign(before,structuredClone({peer,peerHeads}))
			peer.alternatives=[...peer.alternatives.filter(a=>a.beamCount!==peer.beams.length),
				{beamCount:peer.beamCount,source:'grindă-din-punte'}]
			peer.beamCount=peer.beams.length
			peer.hypothesis=true
			for(const h of peerHeads)Object.assign(h,{duration:null,hypothesis:true})
		}else s.alternatives=[...s.alternatives||[],{beamCount:s.beamCount,beams:[...s.beams]}]
		s.beams.push(id)
		s.beamCount=s.beams.length
		s.hypothesis=true
		for(const h of heads)Object.assign(h,{duration:null,hypothesis:true})
		for(const u of records)u.touches.beams.push(id)
		r.signals.push({kind:p.rowSpur||p.shared||p.openBridge||p.terminalArm||p.rowLoop?'grindă-ambiguă':'ramură-la-grindă',heads:[...s.heads],stems:[s.id],beams:[id],
			hypothesis:true,proof:p,before,reservedLines:[p.line],
			note:p.alternative?'Ramură terminală sau linie suplimentară. Durata rămâne deschisă.':p.shared?'Rândul și grinda principală ating aceeași joncțiune a tijei vecine. Incidența rămâne deschisă.':notes[name]+' Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
