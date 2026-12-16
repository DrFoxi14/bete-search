'use strict'
// Evaluation only. Check an annotated event once per reference stem,
// even when several predicted segments correspond to that same stem.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const stages=require('./pen-flag-stages').comparison(process.argv.slice(2))
const root='data/int-results/'
const counts=stages.map(()=>({total:0,matched:0,available:0,retained:0}))
const gained=[],missing=[],inventory={}
for(const page of pages){
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const expected=new Map()
	for(const h of nodes.filter(n=>['noteheadFull','noteheadHalf','noteheadWhole','noteheadFullSmall','noteheadHalfSmall'].includes(n.cls))){
		const marks=h.out.map(k=>byId.get(k))
		const levels=marks.flatMap(n=>{
			const m=/^flag(\d+)th(Up|Down)$/.exec(n.cls)
			return m?[Math.log2(Number(m[1])/4)]:[]
		})
		if(!levels.length)continue
		const spec={head:h.id,flag:Math.max(...levels),hollow:!h.cls.startsWith('noteheadFull'),
			d:marks.filter(n=>n.cls==='augmentationDot'&&n.in.includes(h.id)).length,
			count:marks.filter(n=>n.cls==='beam').length}
		for(const s of marks.filter(n=>n.cls==='stem')){
			if(!expected.has(s.id))expected.set(s.id,[])
			expected.get(s.id).push(spec)
		}
	}
	const results=stages.map((k,i)=>{
		const trace={},stats=counts[i],out=new Map()
		evalPage(page,root+'integral-'+k,trace,{useInkPaths:true})
		const H=new Map(trace.heads),S=new Map(trace.stems)
		const read=s=>JSON.parse(fs.readFileSync(root+'score-'+k+'/'+page+'.'+s+'.json'))
		const vars=read('fill').vars.filter(v=>v.kind==='stem')
		const evidence=read('evidence')
		const r=JSON.parse(fs.readFileSync(root+'integral-'+k+'/'+page+'.json')).relations
		for(const [id,truth] of expected){
			const matched=evidence.filter(t=>S.get(t.stem)===id&&t.heads.length===truth.length&&
				truth.every(q=>t.heads.some(h=>H.get(h)===q.head)))
			const fits=q=>q.reading!=='unassigned'&&truth.every(t=>q.flag===t.flag&&q.d===t.d&&q.count===t.count&&q.hollow===t.hollow)
			const available=matched.some(t=>vars.find(v=>v.ref===t.stem).choices.some(fits))
			const retained=matched.some(t=>t.options.some(fits))
			stats.total++
			if(matched.length)stats.matched++
			if(available)stats.available++
			if(retained)stats.retained++
			assert(!retained||available)
			const proposals=matched.map(t=>{
				const s=r.stems.find(s=>s.id===t.stem)
				const flags=r.signals.filter(q=>q.kind==='steag-ambiguu'&&q.stems?.includes(t.stem))
				return {stem:t.stem,beams:s.beams,flags:flags.map(f=>({level:f.flags,source:f.source}))}
			})
			out.set(id,{matched:matched.length>0,available,retained,proposals})
		}
		return out
	})
	for(const [id,truth] of expected){
		const [a,b]=results.map(t=>t.get(id))
		for(const key of ['matched','available','retained'])assert(!a[key]||b[key],page+' '+id+' lost '+key)
		if(!a.retained&&b.retained)gained.push({page,id,truth})
		if(!b.retained){
			const reason=!b.matched?'unmatched':b.proposals.some(p=>p.flags.length)?'flag-present':
				b.proposals.some(p=>p.beams.length)?'beam-present':'no-flag-or-beam'
			inventory[reason]=(inventory[reason]||0)+1
			missing.push({page,id,truth,reason,...b})
		}
	}
}
console.log({counts,gained:gained.length,inventory})
fs.writeFileSync(root+'score-'+stages[1]+'/flag-domain.json',JSON.stringify({counts,gained,inventory,missing}))
assert.equal(counts[1].available,counts[1].retained)
