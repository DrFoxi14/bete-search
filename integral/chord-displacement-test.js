'use strict'
const assert=require('node:assert/strict')
const {translations}=require('./chord-displacement')
const sets=Array.from({length:8},(_,m)=>[-2,0,1].filter((_,i)=>m&(1<<i)))
function paths(domains){
	let xs=[[]]
	for(const domain of domains)xs=xs.flatMap(p=>domain.filter(x=>!p.length||x>p.at(-1)).map(x=>[...p,x]))
	return xs
}
let cases=0
function check(a,b){
	const shifts=new Set()
	let canDiffer=false
	for(const x of paths(a))for(const y of paths(b)){
		const d=y[0]-x[0]
		if(y.every((v,i)=>v-x[i]===d))shifts.add(d)
		else canDiffer=true
	}
	assert.deepEqual(translations(a,b),{shifts:[...shifts].sort((a,b)=>a-b),canDiffer,conflict:!canDiffer&&!shifts.size})
	cases++
}
for(const a of sets)for(const b of sets)for(const c of sets)for(const d of sets)check([a,b],[c,d])
check([[0,1],[1,2],[2,4]],[[2,3],[3,4],[4,6]])
check([[0],[1],[2]],[[1],[2],[3]])
check([[0],[1],[2]],[[1],[2],[4]])
assert.equal(translations([[0]],[[1],[2]]),undefined)
console.log({cases})
