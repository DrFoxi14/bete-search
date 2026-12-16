'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const {source,suffix:baseSuffix}=require('./rhythm-input')
const suffix=process.argv.includes('--fill-chords')?'-fill-chords':baseSuffix
if(suffix==='-fill-chords')assert.equal(baseSuffix,'-repeat-pairs')
const dir=source
const sum={changedGroups:0,closedBridges:0,conditionalGroups:0,events:0,heads:0,requiresFull:0,values:{},warnings:{},completeBefore:0,completeGroups:0,errors:0,issues:{}}
const report=[]
for(const page of pages){
	const {relations}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
	const {groups}=require('../data/int-results/integral-rhythm'+suffix+'/'+page+'.json')
	const previous={'-pen-staff':'-pen-ledgers','-pen-ledgers':'-pen-transfer','-pen-transfer':'-ledger-fragments','-ledger-fragments':'-ledger-obligation','-ledger-obligation':'-opposed-rows','-opposed-rows':'-row-crossing-bars','-row-crossing-bars':'-ledger-flag-boundary','-ledger-flag-boundary':'-beam-row-trace','-beam-row-trace':'-beam-tip-links','-beam-tip-links':'-bridge-path','-bridge-path':'-beam-chord-axis','-beam-chord-axis':'-beam-face-owner','-beam-face-owner':'-beam-chord-ports','-beam-chord-ports':'-beam-through-tip','-beam-through-tip':'-beam-mass-span','-beam-mass-span':'-row-lobe','-row-lobe':'-row-sprout','-row-sprout':'-beam-open-cell','-beam-open-cell':'-beam-endpoints','-beam-endpoints':'-beam-union','-beam-union':'-flag-shaft-circuit','-flag-shaft-circuit':'-flag-shaft-gap','-flag-shaft-gap':'-beam-head-forks','-beam-head-forks':'-row-chord-leaves','-row-chord-leaves':'-beam-corner','-beam-corner':'-beam-window','-beam-window':'-fork-boundaries','-fork-boundaries':'-shaft-boundaries','-shaft-boundaries':'-boundary-loops','-boundary-loops':'-detached-ledger','-detached-ledger':'-shaft-continuation','-shaft-continuation':'-clef-spines','-clef-spines':'-shaft-cycle-chords','-shaft-cycle-chords':'-shaft-fork-return','-shaft-fork-return':'-shaft-chord-branches','-shaft-chord-branches':'-inner-boundaries','-inner-boundaries':'-row-boundaries','-row-boundaries':'-system-boundaries','-system-boundaries':'-mass-shaft-path','-mass-shaft-path':'-row-spur-hooks','-row-spur-hooks':'-bridge-head-cycle','-bridge-head-cycle':'-beam-end-chords','-beam-end-chords':'-beam-end-conflict','-beam-end-conflict':'-flag-open-pair','-flag-open-pair':'-flag-loop-pair','-flag-loop-pair':'-loop-chord-arm','-loop-chord-arm':'-row-loop-hooks','-row-loop-hooks':'-terminal-arm-hooks','-terminal-arm-hooks':'-open-fork-hooks','-open-fork-hooks':'-split-tip-hooks','-split-tip-hooks':'-row-fork-hooks','-row-fork-hooks':'-shaft-end-hooks','-shaft-end-hooks':'-rim-hooks','-rim-hooks':'-paired-cycle-hooks','-paired-cycle-hooks':'-return-hooks','-return-hooks':'-circuit-hooks','-circuit-hooks':'-port-ownership','-port-ownership':'-port-hooks','-port-hooks':'-flank-dots','-flank-dots':'-row-tip','-row-tip':'-span-dots','-span-dots':'-ledger-cross','-ledger-cross':'-peer-dots','-peer-dots':'-outer-chord-dots','-outer-chord-dots':'-paired-chord-arms','-paired-chord-arms':'-flag-conflicts','-flag-conflicts':'-flag-row-cycle','-flag-row-cycle':'-gap-chord','-gap-chord':'-gap-interval','-gap-interval':'-gap-row','-gap-row':'-gap-mass','-gap-mass':'-gap-fork','-gap-fork':'-row-beam-hooks','-row-beam-hooks':'-exterior-arms','-exterior-arms':'-exterior-beams','-exterior-beams':'-fill-chords','-fill-chords':'-repeat-pairs','-repeat-pairs':'-ledger-tips','-ledger-tips':'-node-dots','-node-dots':'-dot-owners','-dot-owners':'-adjacent-dots','-adjacent-dots':'-row-dots','-row-dots':'-ledger-dots','-ledger-dots':'-recovered-dots','-recovered-dots':'-sharp-ports','-sharp-ports':'-sharp-pair','-sharp-pair':'-flat-pair','-flat-pair':'-flat-prefix','-flat-prefix':'-ledger-bridge','-ledger-bridge':'-opposed-ledger','-opposed-ledger':'-twin-rim','-twin-rim':'-terminal-shaft','-terminal-shaft':'-gap-owner','-gap-owner':'-lobe-ports','-lobe-ports':'-sign-branches','-sign-branches':'-chord-signs','-chord-signs':'-grid-crossing','-grid-crossing':'-grid-pair','-grid-pair':'-chord-rim-return','-chord-rim-return':'-chord-rim-gap','-chord-rim-gap':'-chord-rim','-chord-rim':'-chord-mass-chain','-chord-mass-chain':'-chord-incidence','-chord-incidence':'-chord-splice','-chord-splice':'-chord-flag-ledger','-chord-flag-ledger':'-chord-row-forks','-chord-row-forks':'-detached-fork','-detached-fork':'-rest-terminal','-rest-terminal':'-rest-branch','-rest-branch':'-rest-inner-hook','-rest-inner-hook':'-rest-row-hook','-rest-row-hook':'-rest-mass-fork','-rest-mass-fork':'-rim-relay','-rim-relay':'-rim-outside','-rim-outside':'-rim-dot','-rim-dot':'-rim-carrier','-rim-carrier':'-paired-dots','-paired-dots':'-detached-ring','-detached-ring':'-row-mass-pair','-row-mass-pair':'-row-theta','-row-theta':'-shaft-ring','-shaft-ring':'-shared-faces','-shared-faces':'-paired-faces','-paired-faces':'-natural-arms','-natural-arms':'-rest-fork-open','-rest-fork-open':'-rest-double-hook','-rest-double-hook':'-grid-mass','-grid-mass':'-beam-shaft-pair','-beam-shaft-pair':'-beam-closed-end','-beam-closed-end':'-beam-bridge-splice','-beam-bridge-splice':'-beam-row-fork','-beam-row-fork':'-beam-splice','-beam-splice':'-beam-ledger-pair','-beam-ledger-pair':'-beam-row-gap','-beam-row-gap':'-beam-bar-crossing','-beam-bar-crossing':'-beam-flag-end','-beam-flag-end':'-beam-flag-span','-beam-flag-span':'-beam-chord-release','-beam-chord-release':'-beam-ladder','-beam-ladder':'-beam-route-cycle','-beam-route-cycle':'-beam-dot-hooks','-beam-dot-hooks':'-beam-through-head','-beam-through-head':'-beam-opposite','-beam-opposite':'-beam-open-chain','-beam-open-chain':'-beam-extra-contacts','-beam-extra-contacts':'-beam-inner','-beam-inner':'-beam-nested','-beam-nested':'-beam-row-end','-beam-row-end':'-beam-shared-span','-beam-shared-span':'-beam-rungs','-beam-rungs':'-beam-terminal-mass','-beam-terminal-mass':'-beam-continuation','-beam-continuation':'-beam-carriers','-beam-carriers':'-beam-cycles','-beam-cycles':'-ledger-shift','-ledger-shift':'-ledger-stack','-ledger-stack':'-beam-lens','-beam-lens':'-beam-fork','-beam-fork':'-rest-turn','-rest-turn':'-rest-hook','-rest-hook':'-grid-cycle','-grid-cycle':'-beam-junction','-beam-junction':'-flag-cross','-flag-cross':'-flag-bundle','-flag-bundle':'-ledger-pair','-ledger-pair':'-beam-return','-beam-return':'-beam-bay','-beam-bay':'-beam-strip','-beam-strip':'-beam-border','-beam-border':'-beam-lanes','-beam-lanes':'-beam-turn','-beam-turn':'-beam-interior','-beam-interior':'-open-pair','-open-pair':'-bar-chords','-bar-chords':'-through-row','-through-row':'-row-bridge','-row-bridge':'-row-return','-row-return':'-pocket','-pocket':'-key','-key':'-accidental','-accidental':'-return','-return':'-fork','-fork':'-ownership','-ownership':'-attachment','-attachment':'-mass-cut','-mass-cut':'-levels','-levels':'-terminal','-terminal':'-span','-span':'-pair','-pair':'-hook','-hook':'-mass','-mass':'-staff-loop','-staff-loop':'-rejoin','-rejoin':'-circuit','-circuit':'-shaft','-branches':'-chord-path','-shaft':'-branches'}[suffix]
	if(previous){
		const priorGroups=require('../data/int-results/integral-rhythm'+previous+'/'+page+'.json').groups
		if(['-recovered-dots','-ledger-dots','-row-dots','-adjacent-dots','-node-dots','-outer-chord-dots','-peer-dots','-span-dots','-row-tip','-flank-dots','-row-sprout','-row-lobe'].includes(suffix)){
			const old=JSON.parse(fs.readFileSync('data/int-results/integral'+previous+'/'+page+'.json','utf8')).relations
			const added=relations.signals.slice(old.signals.length)
			const warning=['-flank-dots','-row-lobe'].includes(suffix)?'punct-pe-contur-ambiguu':['-row-sprout','-row-tip'].includes(suffix)?'punct-pe-ramură-ambiguu':'punct-ambiguu'
			assert(added.every(t=>t.kind===warning))
			assert.deepEqual(groups,priorGroups.map(g=>{
				const warn=added.some(t=>t.stems.some(i=>g.members.includes(i)))
				return warn?{...g,warnings:[...new Set([...g.warnings,warning])].sort()}:g
			}))
		}else for(const g of priorGroups.filter(t=>!t.issues.length)){
			assert.deepEqual(groups.find(t=>JSON.stringify(t.members)===JSON.stringify(g.members)),g)
		}
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const base='data/muscima-pp/out/D5'
	const prior=JSON.parse(fs.readFileSync(base+'/'+page+'.json','utf8')).relations
	const before={trace:{}}
	before.e=evalPage(page,base,before.trace)
	const trace={},e=evalPage(page,dir,trace)
	const h=new Map(trace.heads),s=new Map(trace.stems),b=new Map(trace.beams)
	for(const group of groups){
		sum.changedGroups++
		for(const issue of group.issues)sum.issues[issue]=(sum.issues[issue]||0)+1
		if(group.issues.length){assert(!group.events.length);continue}
		sum.conditionalGroups++
		for(const {signal,proof} of group.bridges){
			assert.equal(signal.kind,'punte-deschisă')
			assert.deepEqual(proof.contacts.map(t=>t.stem).sort(),[...group.members].sort())
			assert(proof.contacts.every(t=>t.edges.length&&group.events.some(v=>v.stem===t.stem&&v.beams.includes(proof.beam))))
			if(proof.scope==='current-stem-graph'){
				assert(signal.stems.every(i=>group.members.includes(i)))
				assert.deepEqual(new Set(proof.outside),new Set(signal.near.filter(i=>!group.members.includes(i))))
				assert(proof.route.length&&proof.contacts.every(c=>proof.vertices.includes(c.node)))
			}else assert([...signal.stems,...signal.near].every(i=>group.members.includes(i)))
			sum.closedBridges++
		}
		for(const warning of group.warnings)sum.warnings[warning]=(sum.warnings[warning]||0)+1
		const errors=[],targets=[]
		for(const v of group.events){
			sum.events++
			sum.requiresFull+=v.requiresFull.length
			sum.values[v.baseQuarter]=(sum.values[v.baseQuarter]||0)+1
			sum.heads+=v.heads.length
			assert.equal(v.duration,null)
			const stem=s.get(v.stem),beams=v.beams.flatMap(i=>b.get(i)||[]).sort()
			if(!trace.stemIds.includes(stem))errors.push('missing stem '+v.stem)
			for(const head of v.heads){
				const n=byId.get(h.get(head))
				if(!n||!n.out.includes(stem)){errors.push('attachment '+head);continue}
				targets.push({head:n.id,stem})
				const expected=n.out.filter(i=>byId.get(i).cls==='beam').sort()
				if(n.cls!=='noteheadFull'||n.out.some(i=>/^flag/.test(byId.get(i).cls)))errors.push('other notation '+head)
				if(JSON.stringify(expected)!==JSON.stringify(beams))errors.push('beam identity '+head)
				if(v.baseQuarter!=='1/'+(1n<<BigInt(expected.length)))errors.push('value '+head)
			}
		}
		const components=connected(byId,targets)
		const complete=components.length===1&&status(components[0],relations,{trace,e}).complete
		const completeBefore=components.length===1&&status(components[0],prior,before).complete
		if(completeBefore)sum.completeBefore++
		if(complete)sum.completeGroups++
		sum.errors+=errors.length
		report.push({page,members:group.members,bridges:group.bridges,completeBefore,complete,errors})
	}
}
fs.writeFileSync('data/int-results/rhythm'+suffix+'.json',JSON.stringify({sum,report},null,'\t'))
console.log(sum)
assert(sum.conditionalGroups>0)
assert.equal(sum.errors,0)
assert.equal(sum.completeGroups,sum.conditionalGroups)
