'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir,source}=require('./score-source')
const {evidence}=require('./score-evidence')
const hasTurns=['--pen-turn','--pen-span','--pen-crossing','--pen-overhang','--pen-shared-tip','--pen-flag-run','--pen-island','--pen-flat-neighbor','--pen-flag-return-mass','--pen-paired-leaves','--pen-flag-window','--pen-opposed-tip','--pen-beam-cell','--pen-loose-fork','--pen-row-bend','--pen-fork-turn','--pen-cross-sign','--pen-gap-turn','--pen-bar-chain','--pen-row-bridge-rest','--pen-row-stack','--pen-radial-mark','--pen-interstaff-mark','--pen-row-circuit','--pen-shaft-end','--pen-bar-link','--pen-row-rest-domain','--pen-curl-levels','--pen-row-curl','--pen-row-fork','--pen-row-pair','--pen-row-ownership','--pen-row-hook','--pen-row-span','--pen-rest-fork','--pen-row-turn','--pen-beam-seat','--pen-group-arm','--pen-gap-return','--pen-row-arc','--pen-flag-return-row','--pen-flag-triangle','--pen-quarter-fork','--pen-group-review','--pen-flag-pair','--pen-beam-end','--pen-row-events','--pen-flag-review','--pen-beam-profile','--pen-page-profile','--pen-rest-row','--pen-bar-reach','--pen-flag-row-loop','--pen-flag-shared-row','--pen-flag-cell','--pen-flag-chain','--pen-row-dot','--pen-flag-pocket','--pen-ring-dot','--pen-twin-face','--pen-rim-shaft','--pen-mass-fill','--pen-mass-ring','--pen-ledger-ring','--pen-space-ring','--pen-bar-choice','--pen-flag-incidence','--pen-flag-eye','--pen-flag-tail','--pen-beam-rungs','--pen-inner-arm','--pen-double-track','--pen-shared-voices','--pen-beam-ring','--pen-mass-pivot','--pen-open-cell','--pen-tip-carrier','--pen-flag-fork','--pen-flag-return','--pen-rest-walk','--pen-rest-ports','--pen-prefix-chain','--pen-prefix','--pen-return-cell','--pen-common','--pen-lenses','--pen-fragment','--pen-chord-corner'].some(t=>process.argv.includes(t))
for(const page of pages){
	const read=s=>JSON.parse(fs.readFileSync(dir+page+s+'.json','utf8'))
	const result=evidence(read(''),read('.fill'))
	if(process.argv.includes('--pen-reversal')||process.argv.includes('--pen-chord')||hasTurns){
		const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8'))
		if(hasTurns){
			const previous=JSON.parse(fs.readFileSync('data/int-results/score-pen-chord/'+page+'.evidence.json','utf8'))
			const retired=r.signals.filter(t=>t.source==='pen-turn').map(t=>({
				symbol:t.symbol,event:previous.find(e=>e.stem===t.proof.stem)
			}))
			if(r.signals.some(t=>t.source==='pen-common')){
				const baseline=JSON.parse(fs.readFileSync('data/int-results/score-pen-lenses/'+page+'.evidence.json','utf8'))
				for(const t of r.signals.filter(q=>q.source==='pen-common')){
					const event=baseline.find(e=>e.stem===t.prior.stem.id)
					if(!event)throw Error('Missing competing event')
					const second=result.find(e=>e.stem===t.prior.second.id)
					const unassigned=baseline.find(e=>e.stem===t.prior.second.id)
					if(!second||!unassigned||unassigned.heads.length)throw Error('Missing unassigned shaft')
					second.priorAnchor={symbol:t.symbol,event:unassigned}
					retired.push({symbol:t.symbol,event})
				}
			}
			for(const [source,base] of [['pen-return-cell','pen-common'],['pen-prefix','pen-return-cell'],['pen-prefix-chain','pen-prefix'],['pen-rest-ports','pen-prefix-chain']]){
				const changed=r.signals.filter(t=>t.source===source)
				if(!changed.length)continue
				const baseline=JSON.parse(fs.readFileSync('data/int-results/score-'+base+'/'+page+'.evidence.json','utf8'))
				for(const t of changed)for(const stem of t.prior.stems){
					const event=baseline.find(e=>e.stem===stem.id)
					if(!event)throw Error('Missing competing note')
					retired.push({symbol:t.symbol,event})
				}
			}
			for(const t of r.signals.filter(t=>t.source==='pen-bar-choice')){
				const baseline=JSON.parse(fs.readFileSync('data/int-results/score-pen-flag-incidence/'+page+'.evidence.json','utf8'))
				const event=baseline.find(e=>e.stem===t.proof.stem)
				if(!event)throw Error('Missing competing barline event')
				retired.push({bar:t.bar,event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-rim-shaft')){
				const baseline=JSON.parse(fs.readFileSync('data/int-results/score-pen-mass-fill/'+page+'.evidence.json','utf8'))
				const event=baseline.find(e=>e.stem===t.proof.stem)
				if(!event)throw Error('Missing competing contour event')
				retired.push({head:t.proof.head,event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-beam-end-history')){
				const prior=JSON.parse(fs.readFileSync('data/int-results/score-pen-row-events/'+page+'.evidence.json','utf8'))
				const ids=t.before.stems.map(s=>s.id)
				const events=prior.filter(e=>ids.includes(e.stem))
				if(events.length!==ids.length)throw Error('Missing competing beam events')
				retired.push({beam:t.proof.parent,events,source:'pen-row-events'})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-flag-pair'&&t.before)){
				const prior=JSON.parse(fs.readFileSync('data/int-results/score-pen-beam-end/'+page+'.evidence.json','utf8'))
				const event=prior.find(e=>e.stem===t.before.stem.id)
				if(!event)throw Error('Missing competing flag event')
				retired.push({source:'pen-beam-end',event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-quarter-fork'&&t.prior)){
				const prior=JSON.parse(fs.readFileSync('data/int-results/score-pen-group-review/'+page+'.evidence.json','utf8'))
				const event=prior.find(e=>e.stem===t.prior.stem.id)
				if(!event)throw Error('Missing competing rest event')
				retired.push({source:'pen-group-review',symbol:t.symbol,event})
			}
			fs.writeFileSync(dir+page+'.retired.json',JSON.stringify(retired))
		}
		for(const t of r.signals.filter(t=>t.source==='pen-double-track')){
			const prior=JSON.parse(fs.readFileSync('data/int-results/score-pen-shared-voices/'+page+'.evidence.json','utf8'))
			for(const id of t.stems){
				const event=result.find(e=>e.stem===id)
				event.priorGroup={stems:t.stems,event:prior.find(e=>e.stem===id)}
			}
		}
		for(const t of r.signals.filter(t=>t.source==='pen-mass-pivot')){
			const prior=JSON.parse(fs.readFileSync('data/int-results/score-pen-open-cell/'+page+'.evidence.json','utf8'))
			const event=result.find(e=>e.stem===t.priorAnchor.stem.id)
			event.priorAnchor={head:t.priorAnchor.head,event:prior.find(e=>e.stem===event.stem)}
		}
		const changed=r.signals.filter(t=>t.source==='pen-reversal')
		if(changed.length){
			const prior=JSON.parse(fs.readFileSync('data/int-results/score-pen-anchor/'+page+'.evidence.json','utf8'))
			for(const t of changed){
				const event=result.find(e=>e.stem===t.proof.stem)
				event.priorAnchor={head:t.prior.head,event:prior.find(e=>e.stem===event.stem)}
			}
		}
	}
	fs.writeFileSync(dir+page+'.evidence.json',JSON.stringify(result))
}
