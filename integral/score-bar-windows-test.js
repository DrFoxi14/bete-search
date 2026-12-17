'use strict'
const assert=require('node:assert/strict')
const {analyze,support}=require('./score-bar-windows')
const {solve}=require('./score-equations')
function test(domains,rows=[]){
	const vars=domains.map((d,i)=>({kind:'stem',ref:i,staff:0,lo:i+0.2,hi:i+0.8,choices:d.map(ticks=>({ticks:BigInt(ticks)}))}))
	const independent=solve(domains.map(t=>t.length),rows)
	for(const c of independent)for(const [i,id] of c.ids.entries())vars[id].retained=c.support[i]
	const model={unit:2n,vars,rows,independent,open:[]}
	const r={staves:[{id:0}],barlines:Array.from({length:domains.length+1},(_,id)=>({id,U:id,staves:[0]}))}
	const report=analyze(r,model)
	assert(report.conditional&&!report.reconstructed)
	return {model,r,track:report.tracks[0]}
}
const {track}=test([[8],[6],[8],[8],[6,8]])
assert.deepEqual(track.conflicts,[{start:0,end:1},{start:1,end:2}])
assert.deepEqual(track.windows.map(w=>[w.start,w.end]),[[2,4]])
assert.equal(track.requests[0].reason,'short')
assert.equal(track.requests[0].inspect.checks[0].required,'8')
assert.equal(test([[4],[6],[4]]).track.requests[0].reason,'long')
assert.equal(test([[2,6],[4],[2,6]]).track.requests[0].reason,'mixed')
assert.equal(test([[2,6],[4,6],[2,6]]).track.requests.length,0)
assert.equal(test([[8],[0],[8]]).track.requests[0].alternatives[0].delta,'8')
const empty=test([[4],[4],[4]])
empty.model.vars[1].kind='beam'
assert.equal(analyze(empty.r,empty.model).tracks[0].requests[0].alternatives[0].actual,'0')
const disjoint=test([[2,4],[4,6],[2,6]])
assert.deepEqual(disjoint.track.conflicts,[{start:0,end:2}])
assert.deepEqual(disjoint.track.windows.map(w=>[w.start,w.end]),[[0,1],[1,2]])
// Joint incidence forbids a shared duration despite identical marginals.
const anti=[{target:1n,terms:[0,1].map(id=>({id,values:[0n,1n]}))}]
assert.deepEqual(test([[2,4],[2,4]],anti).track.conflicts,[{start:0,end:1}])
// Exhaustively compare every supported pick against direct enumeration.
let cases=0
for(let bits=0;bits<64;bits++){
	const domains=Array.from({length:3},(_,i)=>[1+(bits>>(2*i)&1),2+(bits>>(2*i+1)&1)])
	for(let ones=0;ones<=3;ones++){
		const rows=[{target:BigInt(ones),terms:[0,1,2].map(id=>({id,values:[0n,1n]}))}]
		const {model,track}=test(domains,rows)
		for(let target=1;target<=3;target++){
			const brute=[]
			for(let mask=0;mask<8;mask++){
				const picks=domains.map((_,i)=>mask>>i&1)
				if(picks.reduce((a,b)=>a+b)===ones&&picks.every((k,i)=>domains[i][k]===target))brute.push(picks)
			}
			const actual=support(model,track.intervals,target)
			assert.equal(!!actual,!!brute.length)
			if(actual){
				assert(brute.some(p=>actual.every(t=>p[t.id]===t.pick)))
				for(const t of actual)assert.deepEqual(t.choices,[...new Set(brute.map(p=>p[t.id]))].sort())
			}
			cases++
		}
	}
}
console.log({cases})
// Nearest neighbours admit 4 or 8. The distant bar permits only 8.
const extended=test([[8],[4,8],[4],[4,8]]).track.requests
assert.deepEqual(extended.map(t=>[t.index,t.start,t.end,t.reason]),[[2,0,3,'short']])
const separated=test([[8],[4,8],[4],[4,8]])
separated.model.vars[1].lo=1
assert(!analyze(separated.r,separated.model).tracks[0].requests.length)
// Compare all minimal flanking disagreements to direct set intersections.
let layouts=0
for(let encoding=0;encoding<3**5;encoding++){
	const domains=Array.from({length:5},(_,i)=>[[2],[3],[2,3]][Math.floor(encoding/3**i)%3])
	const {track}=test(domains)
	const common=(a,b,skip)=>[2,3].filter(t=>domains.every((d,i)=>i<a||i>b||i===skip||d.includes(t)))
	const expected=[],windows=[],conflicts=[]
	for(let start=0;start<domains.length;start++)for(let end=start+1;end<domains.length;end++){
		const ok=common(start,end).length
		if(ok&&(start===0||!common(start-1,end).length)&&(end===4||!common(start,end+1).length))windows.push([start,end])
		if(!ok&&common(start+1,end).length&&common(start,end-1).length)conflicts.push([start,end])
		for(let index=start+1;index<end;index++){
			if(ok||!common(start,end,index).length)continue
			if(index>start+1&&!common(start+1,end).length)continue
			if(index<end-1&&!common(start,end-1).length)continue
			expected.push([start,index,end])
		}
	}
	assert.deepEqual(track.requests.map(t=>[t.start,t.index,t.end]).sort(),expected.sort())
	assert.deepEqual(track.windows.map(t=>[t.start,t.end]),windows)
	assert.deepEqual(track.conflicts.map(t=>[t.start,t.end]),conflicts)
	layouts++
}
console.log({layouts})
