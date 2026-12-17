'use strict'
const {evidence}=require('./score-evidence')
function explain(r,strict,fill,history,keepPrevious=true,hasTurns=true){
	const result=evidence(strict,fill),retired=[]
	if(keepPrevious){
		if(hasTurns){
			for(const t of r.signals.filter(t=>t.source==='pen-prefix-profile')){
				const event=history('pen-clef-column').find(e=>e.stem===t.proof.stem)
				if(!event||!event.heads.includes(t.proof.head))throw Error('Missing competing prefix event')
				retired.push({symbol:t.symbol,head:t.proof.head,event,source:t.source})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-clef-column')){
				const prior=history('pen-header-column')
				for(const id of t.proof.stems){
					const event=prior.find(e=>e.stem===id)
					if(!event||!event.heads.every(h=>t.proof.heads.includes(h)))throw Error('Missing opening-column event')
					retired.push({symbol:t.symbol,event,source:t.source})
				}
			}
			for(const t of r.signals.filter(t=>t.source==='pen-header-column')){
				const prior=history('pen-detached-conflict')
				for(const [i,m] of t.proof.marks.entries()){
					const event=prior.find(e=>e.stem===m.stem)
					if(!event||!event.heads.includes(m.head))throw Error('Missing opening event')
					retired.push({head:m.head,symbol:t.symbols[i],event,source:t.source})
				}
			}
			for(const t of r.signals.filter(t=>t.source==='pen-detached-conflict')){
				const event=history('pen-detached-profile').find(e=>e.stem===t.proof.other)
				if(!event||!event.heads.includes(t.proof.head))throw Error('Missing competing detached event')
				retired.push({head:t.proof.head,event,source:t.source})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-rim-stem'||t.source==='pen-pocket-rim')){
				const event=history(t.source==='pen-pocket-rim'?'pen-rim-stem':'pen-exterior-contour').find(e=>e.stem===t.proof.stem)
				if(!event||!event.heads.includes(t.proof.head))throw Error('Missing competing rim stem')
				retired.push({head:t.proof.head,event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-row-incidence')){
				const event=history('pen-rest-split-tip').find(e=>e.stem===t.proof.stem)
				const current=result.find(e=>e.stem===t.proof.stem)
				if(!event||!current||!event.heads.includes(t.proof.head))throw Error('Missing competing chord')
				current.priorChord={head:t.proof.head,event}
			}
			const previous=history('pen-chord')
			retired.push(...r.signals.filter(t=>t.source==='pen-turn').map(t=>({
				symbol:t.symbol,event:previous.find(e=>e.stem===t.proof.stem)
			})))
			if(r.signals.some(t=>t.source==='pen-common')){
				const baseline=history('pen-lenses')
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
			for(const [source,base] of [['pen-return-cell','pen-common'],['pen-prefix','pen-return-cell'],['pen-prefix-chain','pen-prefix'],['pen-rest-ports','pen-prefix-chain'],['pen-flat-ports','pen-rest-twins'],['pen-rest-split-tip','pen-flat-ports']]){
				const changed=r.signals.filter(t=>t.source===source&&(source!=='pen-flat-ports'||t.proof.form==='flat')&&(source!=='pen-rest-split-tip'||t.proof.form==='mark'))
				if(!changed.length)continue
				const baseline=history(base)
				for(const t of changed)for(const stem of t.prior.stems){
					const event=baseline.find(e=>e.stem===stem.id)
					if(!event)throw Error('Missing competing note')
					retired.push({symbol:t.symbol,event})
				}
			}
			for(const t of r.signals.filter(t=>t.source==='pen-exterior-sign'||t.source==='pen-exterior-cycles'||t.source==='pen-row-loop'&&t.proof.form==='natural')){
				const event=history(t.source==='pen-row-loop'?'pen-row-echo':t.source==='pen-exterior-cycles'?'pen-beam-row-gap':'pen-rest-junction').find(e=>e.stem===t.proof.stem)
				if(!event)throw Error('Missing exterior note alternative')
				retired.push({symbol:t.symbol,event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-bar-choice')){
				const baseline=history('pen-flag-incidence')
				const event=baseline.find(e=>e.stem===t.proof.stem)
				if(!event)throw Error('Missing competing barline event')
				retired.push({bar:t.bar,event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-bar-overlap')){
				const event=history('pen-flat-neighbor').find(e=>e.stem===t.proof.stem)
				if(!event)throw Error('Missing interstaff event')
				retired.push({bars:t.bars,event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-flag-joint'||t.source==='pen-flag-return-tip')){
				const prior=history(t.source==='pen-flag-joint'?'pen-bar-overlap':'pen-flag-joint')
				const event=prior.find(e=>e.stem===t.proof.other)
				const owner=result.find(e=>e.stem===t.proof.stem)
				if(!event||!owner)throw Error('Missing competing flag event')
				owner.priorFlagOwner=prior.find(e=>e.stem===owner.stem)
				retired.push({flagOwner:owner.stem,event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-rim-shaft')){
				const baseline=history('pen-mass-fill')
				const event=baseline.find(e=>e.stem===t.proof.stem)
				if(!event)throw Error('Missing competing contour event')
				retired.push({head:t.proof.head,event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-beam-end-history')){
				const prior=history('pen-row-events')
				const ids=t.before.stems.map(s=>s.id)
				const events=prior.filter(e=>ids.includes(e.stem))
				if(events.length!==ids.length)throw Error('Missing competing beam events')
				retired.push({beam:t.proof.parent,events,source:'pen-row-events'})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-flag-pair'&&t.before)){
				const prior=history('pen-beam-end')
				const event=prior.find(e=>e.stem===t.before.stem.id)
				if(!event)throw Error('Missing competing flag event')
				retired.push({source:'pen-beam-end',event})
			}
			for(const t of r.signals.filter(t=>t.source==='pen-quarter-fork'&&t.prior)){
				const prior=history('pen-group-review')
				const event=prior.find(e=>e.stem===t.prior.stem.id)
				if(!event)throw Error('Missing competing rest event')
				retired.push({source:'pen-group-review',symbol:t.symbol,event})
			}
		}
		for(const t of r.signals.filter(t=>t.source==='pen-double-track')){
			const prior=history('pen-shared-voices')
			for(const id of t.stems){
				const event=result.find(e=>e.stem===id)
				event.priorGroup={stems:t.stems,event:prior.find(e=>e.stem===id)}
			}
		}
		for(const t of r.signals.filter(t=>t.source==='pen-mass-pivot')){
			const prior=history('pen-open-cell')
			const event=result.find(e=>e.stem===t.priorAnchor.stem.id)
			event.priorAnchor={head:t.priorAnchor.head,event:prior.find(e=>e.stem===event.stem)}
		}
		for(const t of r.signals.filter(t=>t.source==='pen-shared-axis')){
			const previous=history('pen-ledger-pivot')
			const events=t.prior.stems.map(s=>previous.find(e=>e.stem===s.id))
			if(!events.every(Boolean))throw Error('Missing competing split stem')
			for(const id of t.stems)result.find(e=>e.stem===id).priorSplit={events}
		}
		const orientations=new Map([
			['pen-beam-interior','pen-chord-arms'],['pen-beam-return','pen-beam-interior'],
			['pen-row-pivot','pen-beam-return'],['pen-ledger-pivot','pen-row-pivot']
		])
		for(const t of r.signals.filter(t=>orientations.has(t.source))){
			const event=result.find(e=>e.stem===t.proof.stem)
			const previous=history(orientations.get(t.source)).find(e=>e.stem===t.proof.stem)
			if(!event||!previous)throw Error('Missing competing beam orientation')
			event.priorAnchor={head:t.prior.head,event:previous}
		}
		const changed=r.signals.filter(t=>t.source==='pen-reversal')
		if(changed.length){
			const prior=history('pen-anchor')
			for(const t of changed){
				const event=result.find(e=>e.stem===t.proof.stem)
				event.priorAnchor={head:t.prior.head,event:prior.find(e=>e.stem===event.stem)}
			}
		}
	}
	return {result,retired}
}
module.exports={explain}
