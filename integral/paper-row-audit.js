'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const space=process.argv.includes('--space'),core=space||process.argv.includes('--core')
const {review}=require(space?'./space-cut':core?'./core-row':'./paper-row')
const root='data/int-results/',src=root+'integral-chord-contacts'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const counts={pages:0,proposed:0,verified:0,new:0,refined:0,already:0,unknown:0,conflicts:0,enclosures:0,singleSide:0,independent:0,closedGaps:0,portCuts:0,cuts:0,prior:0,divider:0,comparable:0,multiplePartners:0,chordPairs:0,verifiedPairs:0,narrowerPairs:0,uniquePairs:0}
const distribution=[]
const experiments={contact:[0,0,0],split:[0,0,0],observed:[0,0,0],interlaced:[0,0,0],terminal:[0,0,0]}
for(const page of pages){
	const input=read(src+'/'+page),saved=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const prior=saved.contactPosition,snapshot=JSON.stringify([input,prior])
	const paper=core?require('./paper-row').review(input,im,prior):null
	const filled=space?require('./core-row').review(input,im,prior,paper):null
	const result=review(input,im,prior,paper,filled)
	assert(result.conditional&&!result.reconstructed)
	assert.equal(snapshot,JSON.stringify([input,prior]))
	assert.deepEqual(ink,im.v)
	counts.conflicts+=result.conflicts.length
	if(space)counts.singleSide+=result.unresolved.length
	assert(!result.chordOrder.groups.some(t=>t.conflict))
	const trace={},ev=evalPage(page,src,trace),mapping=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const opened={...im,v:im.v.slice()}
	for(const t of result.proposals){
		counts.proposed++
		if(core){
			const h=input.relations.heads.find(h=>h.id===t.head)
			const k=Math.round(h.x)+im.width*Math.round(h.y)
			if(space){
				assert(h.hollow===false&&im.v[k])
				if(t.enclosure){
					counts.enclosures++
					assert.equal(t.enclosure.ports.length,4)
					for(const port of t.enclosure.ports){
						const copy={...im,v:im.v.slice()}
						for(const [x,y] of port)copy.v[y*im.width+x]=0
						const reduced=review(input,copy,prior,paper,filled)
						assert(!reduced.proposals.some(q=>q.head===t.head))
						counts.portCuts++
					}
				}
				else assert.equal(t.cuts.length,2)
				for(const path of t.cuts){
					const copy={...im,v:im.v.slice()}
					for(const [x,y] of path.paper){
						assert(!im.v[y*im.width+x])
						copy.v[y*im.width+x]=255
					}
					const reduced=review(input,copy,prior,paper,filled)
					const other=reduced.proposals.find(q=>q.head===t.head)
					if(other){
						assert(t.cuts.length===2&&other.index===t.index&&other.enclosure)
						assert.deepEqual(t.contacts,other.contacts)
						const graph=input.res.graph
						const evidence=require('./space-ports').bracket(h,graph.masses[t.mass],graph,t.contacts,im)
						assert.deepEqual(other.enclosure,evidence)
						for(const port of other.enclosure.ports)for(const [x,y] of port)assert(im.v[y*im.width+x])
						counts.independent++
					}
					counts.closedGaps++
				}
				const erased={...im,v:im.v.slice()}
				for(const contact of t.contacts)for(const id of contact.nodes){
					for(const [x,y] of input.res.graph.nodes[id].pixels)erased.v[y*im.width+x]=0
				}
				assert(!review(input,erased,prior,paper,filled).proposals.some(q=>q.head===t.head))
				opened.v[k]=0
				continue
			}
			assert(!h.hollow&&im.v[k]&&(t.paths.length||t.interlaced))
			if(t.interlaced||t.end){
				const ports=t.end?[...t.end.row,t.end.shaft]:t.interlaced.ports
				for(const port of ports){
					const [x,y]=port.pixels[0],key=im.width*y+x
					const copy={...im,v:im.v.slice()}
					assert(copy.v[key])
					copy.v[key]=0
					const reduced=review(input,copy,prior,paper)
					assert(!reduced.proposals.some(q=>q.head===t.head))
					counts.portCuts++
				}
			}
			opened.v[k]=0
			continue
		}
		if(t.divider!==undefined)counts.divider++
		if(t.pairs.length>1)counts.multiplePartners++
		const f=input.res.graph.faces.find(f=>f.id===t.face)
		const [y,x]=f.runs[0],k=y*im.width+x-1
		assert(im.v[k])
		opened.v[k]=0
	}
	const cut=review(input,opened,prior,paper,filled)
	for(const t of result.proposals){
		assert(!cut.proposals.some(p=>p.head===t.head))
		counts.cuts++
	}
	const positions=new Map()
	const report=space?{page,space:0,split:0}: {page,interlaced:0,unresolved:0,opposing:0}
	for(const h of input.relations.heads){
		const p=result.proposals.find(t=>t.head===h.id),old=prior.heads.find(t=>t.head===h.id)
		const n=byId.get(mapping.get(h.id))
		const st=ev.clefTruth.find(s=>s.staff===h.staff&&s.strict&&n?.out.includes(s.gt))
		const cells=st?byId.get(st.gt).out.map(i=>byId.get(i)):[]
		const index=cls=>cells.filter(p=>p.cls===cls).sort((a,b)=>a.top-b.top).findIndex(p=>n.out.includes(p.id))
		const row=index('staffLine'),spaceIndex=index('staffSpace')
		const known=row!==-1||spaceIndex!==-1
		if(core&&!space&&!h.hollow&&old?.indices.length>1&&old.support.length===1&&old.support[0].kind==='line'){
			const b=old.support[0],slot=!known?2:b.row===row?0:1
			experiments.contact[slot]++
			if(b.split)experiments.split[slot]++
			if(p)experiments[p.end?'terminal':p.interlaced?'interlaced':'observed'][slot]++
			if(p?.interlaced)report.interlaced++
			if(b.split&&!p){
				report.unresolved++
				if(slot===1)report.opposing++
			}
		}
		if(space&&p){
			report.space++
			if(old.support.some(b=>b.kind==='line'&&b.split))report.split++
		}
		if(!known){if(p)counts.unknown++;continue}
		counts.comparable++
		const truth=row!==-1?row*2:spaceIndex*2-1
		positions.set(h.id,truth)
		const previous=paper?.proposals.find(t=>t.head===h.id)||filled?.proposals.find(t=>t.head===h.id)
		if(previous){assert(!p&&previous.index===truth);counts.prior++}
		else if(old?.indices.length===1){assert.equal(old.indices[0],truth);counts.prior++}
		for(const group of result.chordOrder.groups){
			const i=group.heads.indexOf(h.id)
			if(i>=0)assert(group.values[i].includes(truth))
		}
		if(!p)continue
		assert.equal(p.index,truth,page+'/'+h.id)
		counts.verified++
		counts[!old?'new':old.indices.length===1?'already':'refined']++
	}
	for(const group of result.chordOrder.groups){
		const before=(filled||paper||saved).chordOrder.groups.find(t=>t.stem===group.stem)
		for(const {i,j,deltas} of group.pairs){
			const a=group.heads[i],b=group.heads[j]
			counts.chordPairs++
			if(!positions.has(a)||!positions.has(b))continue
			counts.verifiedPairs++
			assert(deltas.includes(positions.get(b)-positions.get(a)))
			const old=before?.pairs.find(t=>before.heads[t.i]===a&&before.heads[t.j]===b)
			if(old&&deltas.length<old.deltas.length)counts.narrowerPairs++
			if(deltas.length===1)counts.uniquePairs++
		}
	}
	distribution.push(report)
	counts.pages++
}
console.log(counts)
if(space){
	assert.equal(counts.closedGaps,2*(counts.proposed-counts.enclosures))
	assert.equal(counts.portCuts,4*counts.enclosures)
	console.table(distribution)
}
else if(core){
	console.log(experiments)
	console.table(distribution)
	assert.equal(counts.portCuts,2*experiments.interlaced[0]+3*experiments.terminal[0])
}
assert.equal(counts.pages,pages.length)
assert.equal(counts.verified,counts.proposed)
assert(counts.new+counts.refined>0)
