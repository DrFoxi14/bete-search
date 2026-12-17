'use strict'
const assert=require('node:assert/strict')
const {network}=require('./score-staff-steps')
const unique=xs=>[...new Set(xs)].sort((a,b)=>a-b)
let count=0
for(const links of [[[0,1],[1,2]],[[0,2],[1,2]],[[0,1],[1,2],[2,0]],[[0,1],[0,2],[1,2]]]){
	for(let mask=0;mask<512;mask++){
		const domains=new Map([0,1,2].map(i=>[i,[-1,0,2].filter((_,j)=>mask&(1<<(3*i+j)))]))
		const rows=[]
		for(const a of domains.get(0))for(const b of domains.get(1))for(const c of domains.get(2)){
			const v=[a,b,c]
			if(links.every(([i,j])=>v[i]<v[j]))rows.push(v)
		}
		const q=network(domains,links.map(heads=>({heads})))
		assert.equal(q.components.length,1)
		assert.equal(q.components[0].conflict,!rows.length)
		for(const i of domains.keys()){
			assert.deepEqual(q.get(i)||[],unique(rows.map(t=>t[i])))
			for(const j of domains.keys())assert.deepEqual(q.differences(i,j),unique(rows.map(t=>t[j]-t[i])))
		}
		count++
	}
}
const q=network(new Map([[0,[0]],[1,[0]],[2,[1]],[3,[2,3]]]),[{heads:[0,1]}])
assert.deepEqual(q.differences(0,2),[])
assert.deepEqual(q.differences(2,3),[1,2])
console.log({count})
