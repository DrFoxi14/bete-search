'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const {forks}=require('./score-voice-forks')
const read=k=>JSON.parse(fs.readFileSync('data/int-results/score-pen-detached-conflict/'+k+'.json'))
const {reports}=read('system-bars-local-audit')
const pages=require('../data/muscima-pp/splits.json').waves.v1.pages
const stats={pages:pages.length,sides:0,serial:0,schedules:0,correct:0,wrong:0,reviewCorrect:0,reviewWrong:0}
for(const p of pages){
	const model=read(p+'.systemBars').model,m=read(p+'.fill'),f=read(p+'.review').voiceForks
	assert.deepEqual(f,forks(m,model))
	const rows=m.rows.filter(r=>r.kind==='incidence')
	for(const [i,s] of model.sides.entries()){
		stats.sides++
		const serial=new Set()
		for(const {ticks,choices} of f.sides[i])for(const [option,lanes] of choices){
			const r=s.readings[option],o=s.options[option]
			assert.equal(r.option,option)
			assert.equal(lanes.length,r.events.length)
			const clock=[0n,0n],voices=new Map()
			let last=0n
			for(const [j,e] of r.events.entries()){
				const l=lanes[j],d=BigInt(e.ticks)
				assert('01s'.includes(l))
				const start=l==='s'?clock[0]:clock[l]
				assert(start>=last)
				last=start
				if(l==='s')assert.equal(clock[0],clock[1])
				else voices.set(e.id,l)
				if(l!=='1')clock[0]+=d
				if(l!=='0')clock[1]+=d
			}
			assert.deepEqual(clock,[BigInt(ticks),BigInt(ticks)])
			const picks=new Map(s.ids.map((id,j)=>[id,o.picks[j]]))
			const links=[]
			for(const {terms:[stem,...beams]} of rows){
				if(!picks.has(stem.id))continue
				for(const b of beams)if(BigInt(b.values[picks.get(b.id)]))links.push([stem.id,b.id])
			}
			let size
			do{
				size=voices.size
				for(const [a,b] of links){
					if(voices.has(a)&&voices.has(b))assert.equal(voices.get(a),voices.get(b))
					if(voices.has(a))voices.set(b,voices.get(a))
					if(voices.has(b))voices.set(a,voices.get(b))
				}
			}while(size!==voices.size)
			if(!voices.size){
				assert.equal(ticks,o.ticks)
				serial.add(option)
			}
			stats.schedules++
		}
		assert.equal(serial.size,s.readings.length)
		stats.serial+=serial.size
	}
	for(const [j,g] of f.groups.entries()){
		assert(model.uniform[j].ticks.every(t=>g.common.includes(t)))
		for(const i of g.ids){
			const s=model.sides[i]
			const q=reports.find(r=>r.page===p&&r.staff===s.staff&&r.bars.join()===s.bars.join())
			const flagged=g.reviews.some(r=>r.id===i)
			if(q.uniform.readings!==1){
				assert(!flagged)
				continue
			}
			const signatures=new Set()
			for(const t of f.sides[i])if(g.common.includes(t.ticks))for(const [o,lanes] of t.choices){
				const c=[0n,0n]
				signatures.add(s.readings[o].events.map((e,k)=>{
					const l=lanes[k],start=c[l==='1'?1:0]
					if(l!=='1')c[0]+=BigInt(e.ticks)
					if(l!=='0')c[1]+=BigInt(e.ticks)
					return e.pick+'@'+start
				}).join())
			}
			assert.equal(flagged,signatures.size>1)
			stats[q.uniform.hit?'correct':'wrong']++
			if(flagged){
				stats[q.uniform.hit?'reviewCorrect':'reviewWrong']++
				console.log(p,s.staff,s.bars,q.uniform.hit,g.common)
			}
		}
	}
}
console.log(stats)
