'use strict'
// Conditional on complete dot proposals, a single voice, common duration
// within each chord, and no tuplets. Never derive a target from the group.
function solve(group,signals,target=null){
	if(group.issues.length||!group.events.length)return null
	return solveCounts(group.events.map(e=>({...e,count:e.beams.length})),signals,target)
}
function solveCounts(events,signals,target=null){
	if(!events.length||events.some(e=>!Number.isSafeInteger(e.count)||e.count<0))throw Error('Invalid beam counts')
	const blocked=reason=>({reason,duration:null})
	const used=new Set(),domains=[]
	for(const e of events){
		const counts=new Set([0])
		const owners=new Set()
		for(const t of signals){
			const touches=t.stems?.includes(e.stem)||t.heads?.some(h=>e.heads.includes(h))
			if(!touches)continue
			if(t.kind==='contact-ambiguu')return blocked('shared-ink')
			if(t.kind!=='punct-ambiguu'&&t.kind!=='punct-pe-ramură-ambiguu'&&t.kind!=='punct-pe-contur-ambiguu')continue
			if(t.stems?.length!==1||t.stems[0]!==e.stem||!t.heads?.length||!t.items?.length||
				!Number.isSafeInteger(t.dots)||t.dots<1)return blocked('dot-scope')
			for(const h of t.heads){
				if(!e.heads.includes(h)||owners.has(h))return blocked('dot-owner')
				owners.add(h)
			}
			for(const i of t.items){
				const key=i.kind+':'+i.id
				if(used.has(key))return blocked('reused-ink')
				used.add(key)
			}
			counts.add(t.dots)
		}
		if(counts.size>2)return blocked('chord-disagreement')
		domains.push([...counts])
	}
	// In quarter units, b beams and d dots give (2^(d+1)-1)/2^(b+d).
	const scale=Math.max(...events.map((e,i)=>e.count+Math.max(...domains[i])))
	const unit=1n<<BigInt(scale)
	const format=n=>{
		let den=unit
		while(den>1n&&!(n&1n)){den>>=1n;n>>=1n}
		return n+'/'+den
	}
	const values=events.map((e,i)=>domains[i].map(d=>((2n<<BigInt(d))-1n)<<BigInt(scale-e.count-d)))
	const advance=(set,vs)=>new Set([...set].flatMap(a=>vs.map(b=>a+b)))
	const left=[new Set([0n])],right=[new Set([0n])]
	for(const vs of values)left.push(advance(left.at(-1),vs))
	for(const vs of [...values].reverse())right.unshift(advance(right[0],vs))
	let goal=null
	if(target!==null){
		const [n,d]=target.split('/').map(BigInt)
		if(!(d>0n&&n>0n))throw Error('Invalid span')
		if(n*unit%d!==0n||!left.at(-1).has(n*unit/d))return blocked('incompatible-span')
		goal=n*unit/d
	}
	const totals=[...left.at(-1)].sort((a,b)=>a<b?-1:a>b?1:0).map(format)
	return {totals,target,duration:null,events:events.map((e,i)=>{
		const options=values[i].flatMap((v,j)=>goal===null||[...left[i]].some(a=>right[i+1].has(goal-v-a))?
			[{dots:domains[i][j],quarter:format(v)}]:[])
		return {stem:e.stem,heads:e.heads,requiresFull:e.requiresFull,options,duration:null}
	})}
}
module.exports={solve,solveCounts}
