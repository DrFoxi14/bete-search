'use strict'
const {solve}=require('./score-equations')
const sorted=ids=>[...new Set(ids)].sort((a,b)=>a-b)

// A bridge is a choice of one contact set, never a separate bit at
// each shaft. Evaluate only components with at most one listed carrier.
function groups(r,events){
	const byStem=new Map(events.map(t=>[t.stem,t]))
	const result=[]
	for(const [signal,t] of r.signals.entries()){
		if(t.kind!=='punte-deschisă'||t.stems.length<2)continue
		const ids=sorted(t.stems)
		if(ids.length!==t.stems.length)continue
		const stems=ids.map(i=>r.stems.find(s=>s.id===i))
		if(stems.some(s=>!s||!s.heads.length||!byStem.has(s.id)))continue
		const beams=r.beams.filter(b=>b.stems.some(i=>ids.includes(i)))
		if(beams.length>1)continue
		const beam=beams[0],listed=sorted(beam?.stems||[])
		if(listed.some(i=>!ids.includes(i))||beam&&listed.length<2)continue
		if(stems.some(s=>s.beams.length!==Number(listed.includes(s.id))||
			s.beams.some(i=>i!==beam?.id)))continue
		const choices=[[],ids]
		if(beam&&listed.length!==ids.length)choices.push(listed)
		const vars=[{kind:'bridge',choices}],rows=[]
		for(const s of stems){
			const options=byStem.get(s.id).options
			const owner=s.heads.map(i=>r.heads.find(h=>h.id===i))
			if(owner.some(h=>!h||h.stems.length!==1||h.stems[0]!==s.id))break
			// Preserve the previously observed dot variants. A stem with
			// a definite hollow head cannot acquire a beam here.
			const marks=sorted(options.filter(q=>!q.hollow&&!q.revise.length&&!q.flag).map(q=>q.d))
			if(!marks.length)break
			const local=marks.flatMap(d=>[0,1].map(count=>({d,count,flag:0,hollow:false,duration:null})))
			const id=vars.length
			vars.push({kind:'stem',stem:s.id,heads:s.heads,choices:local})
			rows.push({stem:s.id,target:0n,terms:[{id:0,values:choices.map(a=>a.includes(s.id)?-1n:0n)},
				{id,values:local.map(q=>BigInt(q.count))}]})
		}
		if(rows.length!==ids.length)continue
		const [c]=solve(vars.map(v=>v.choices.length),rows)
		result.push({signal,beam:beam?.id??null,stems:ids,vars,witnesses:c.witnesses,support:c.support,
			conditional:true,assumptions:['one-carrier-at-most','full-heads','fixed-ownership','no-flags'],
			duration:null})
	}
	return result.filter(g=>!result.some(q=>q!==g&&g.stems.some(i=>q.stems.includes(i))))
}
module.exports={groups}
