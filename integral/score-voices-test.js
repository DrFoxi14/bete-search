'use strict'
const assert=require('node:assert/strict')
const {partitions,join,side}=require('./score-voices')
const {clock,timeline}=require('./score-time')
function oracle(values){
	const results=new Set()
	function split(i,sums){
		if(i===values.length){
			if(sums.every(v=>v===sums[0]))results.add(String(sums[0]))
			return
		}
		for(let j=0;j<=sums.length;j++){
			const s=sums.slice()
			s[j]=(s[j]||0n)+values[i]
			split(i+1,s)
		}
	}
	split(0,[])
	return [...results].sort()
}
let cases=0
function test(a){
	if(a.length){
		const got=partitions(a.map((ticks,i)=>({ids:[i],ticks})))
		assert.deepEqual(got.map(t=>t.ticks).sort(),oracle(a))
		for(const t of got){
			assert.deepEqual(t.voices.flat().sort(),a.map((_,i)=>i))
			for(const v of t.voices)assert.equal(v.reduce((s,j)=>s+a[j],0n),BigInt(t.ticks))
		}
		cases++
	}
	if(a.length<6)for(const d of [1n,2n,3n])test([...a,d])
}
test([])
const small={ids:[1],options:[{ticks:'4',voices:[[1]],picks:[0]}]}
const other={ids:[1],options:[{ticks:'4',voices:[[1]],picks:[1]}]}
assert.deepEqual(join([small,other]),[])
const m={vars:[{kind:'beam',retained:[0,1],choices:[{take:0},{take:1}]},
	...[1,2].map(()=>({kind:'stem',retained:[0,1],choices:[{ticks:'4'},{ticks:'2'}]}))],
	independent:[{ids:[0,1,2],rows:[0,1]}],rows:[1,2].map(id=>({target:'0',terms:[{id,values:['0','1']},{id:0,values:['0','-1']}]}))}
const result=side(m,0,[1,2])
assert.equal(result.options.length,3)
assert(result.options.every(o=>o.voices.length===1||!o.picks[0]))
const path=[[0,1],[1,2]]
const span=(a,b,ticks)=>({bars:[a,b],ticks})
assert(clock(path,[span(0,2,1)]))
assert(!clock(path,[span(0,2,4),span(1,2,4)]))
assert(clock(path,[span(0,2,4),span(0,1,1),span(1,2,3)]))
assert(!clock(path,[span(0,2,4),span(0,1,1),span(1,2,2)]))
assert(!clock([...path,[2,0]],[]))
const synthetic={sides:[small,other],systems:[0,1].map(i=>({sides:[i],bars:[i,i+1],common:[{ticks:'4'}]}))}
assert(!timeline(synthetic,{staves:[]}).chains[0].solutions.length)
console.log({exhaustivePartitions:cases})

// Exhaust all binary relations on two overlapping pairs of variables.
// The first two options differ only on a private variable.
function choices(mask){
	const options=[]
	for(let k=0;k<4;k++)if(mask&(1<<k))for(const local of [0,1]){
		options.push({ticks:'1',picks:[k>>1,k&1,local]})
	}
	return options
}
for(let a=1;a<16;a++)for(let b=1;b<16;b++){
	const left=choices(a),right=choices(b),expected=[]
	for(const [i,t] of left.entries())for(const [j,u] of right.entries()){
		if(t.picks[1]===u.picks[0])expected.push([i,j])
	}
	const test={sides:[{ids:[0,1,3],options:left},{ids:[1,2,4],options:right}],
		systems:[{bars:[0,1],sides:[0],common:[{ticks:'1'}]},{bars:[1,2],sides:[1],common:[{ticks:'1'}]}]}
	const result=timeline(test,{staves:[]}).chains[0].solutions
	assert.equal(result.length,Number(expected.length>0))
	if(!result.length)continue
	assert.deepEqual(result[0].intervals.map(t=>t.witness[0]),expected[0])
	assert.equal(result[0].optionTuples,String(expected.length))
	for(const [i,t] of result[0].intervals.entries()){
		assert.deepEqual(t.support,[[...new Set(expected.map(u=>u[i]))].sort((a,b)=>a-b)])
	}
}
const binary=(id,times)=>({ids:[id],options:times.map((ticks,i)=>({ticks,picks:[i]}))})
const linked={sides:[binary(0,['1','1']),binary(0,['1','2'])],
	systems:[{bars:[0,1],sides:[0],common:[{ticks:'1'}]},{bars:[1,2],sides:[1],common:[{ticks:'1'},{ticks:'2'}]}]}
const solutions=timeline(linked,{staves:[]}).chains[0].solutions
assert.deepEqual(solutions.map(s=>s.intervals.map(t=>t.support[0])),[[[0],[0]],[[1],[1]]])
assert.deepEqual(timeline(synthetic,{staves:[]}).chains[0].conflict,[0,1])
const many=Array.from({length:60},(_,i)=>binary(i,['1','1']))
const large={sides:many,systems:[{bars:[0,1],sides:many.map((_,i)=>i),common:[{ticks:'1'}]}]}
assert.equal(timeline(large,{staves:[]}).chains[0].solutions[0].optionTuples,String(2n**60n))
