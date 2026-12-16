'use strict'
// Exact minimum separating sets for one inventory and one total.
// A query is a property of a particular event. No answers are presumed.
function distinguish(rows,target){
	const keys=Object.keys(rows[0]||{}).filter(k=>rows.some(r=>r[k]!==rows[0][k]))
	if(rows.length<=1)return [[]]
	const diffs=new Set()
	for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
		if(target!==undefined&&target!==i&&target!==j)continue
		let d=0n
		for(const [k,key] of keys.entries())if(rows[i][key]!==rows[j][key])d|=1n<<BigInt(k)
		if(!d)return []
		diffs.add(d)
	}
	const minimal=[...diffs].filter(d=>![...diffs].some(t=>t!==d&&(t&d)===t))
	const seen=new Set(),answers=[]
	let best=Infinity
	function visit(mask,size){
		if(size>best||seen.has(mask))return
		seen.add(mask)
		const pending=minimal.find(d=>!(mask&d))
		if(!pending){
			if(size<best)answers.length=0
			best=size
			answers.push(keys.filter((_,k)=>mask&(1n<<BigInt(k))))
			return
		}
		if(size===best)return
		for(let bits=pending;bits;bits&=bits-1n)visit(mask|(bits&-bits),size+1)
	}
	visit(0n,0)
	return answers
}
function queries(m,readings){
	const groups=new Map()
	for(const {option,events} of readings){
		if(!events)continue
		const ticks=String(events.reduce((a,e)=>a+BigInt(e.ticks),0n))
		const ids=events.map(e=>e.id),key=JSON.stringify([ticks,ids])
		if(!groups.has(key))groups.set(key,{ticks,ids,options:[],rows:[]})
		const group=groups.get(key),row={}
		for(const e of events){
			const t=m.vars[e.id],q=t.choices[e.pick]
			for(const field of ['flag','count','hollow','d','reading'])row[e.id+'.'+field]=q[field]??null
		}
		group.options.push(option)
		group.rows.push(row)
	}
	return [...groups.values()].map(({ticks,ids,options,rows})=>({ticks,ids,options,questions:distinguish(rows),
		witnesses:rows.map((row,i)=>distinguish(rows,i).map(set=>set.map(key=>[key,row[key]])))}))
}
module.exports={distinguish,queries}
