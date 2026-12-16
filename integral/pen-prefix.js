'use strict'
const {index}=require('./cross-index')
const {openings}=require('./flat-prefix')
const {rasterTips}=require('./ink-tip')
function proposals(r,starts){
	const symbol=id=>r.symbols.find(t=>t.id===id)
	const out=[]
	for(const {staff,clef,kind,marks} of starts){
		if(r.keyFragments.some(t=>t.staff===staff))continue
		const [first,next]=marks
		if(!first?.direct.length||!first.heads.length||!next||first.right>=next.left)continue
		if(next.heads.length||next.stems.length||!first.contacts.some(i=>next.contacts.includes(i)))continue
		const peers=r.keyFragments.filter(t=>{
			if(t.staff===staff||symbol(t.clef)?.kind!==kind||!t.peers?.length)return false
			const [lead,...rest]=t.members
			if(!rest.length||lead.rows.join()!==first.rows.join())return false
			if(!t.members.every(m=>symbol(m.symbol)?.kind==='bemol'))return false
			// A merged neighbour can witness several row contacts but
			// cannot establish the number of signs or their allocation.
			return rest.every(m=>m.rows.some(i=>next.rows.includes(i)))&&
				next.rows.every(i=>rest.some(m=>m.rows.includes(i)))
		}).map(t=>t.staff).sort((a,b)=>a-b)
		if(!peers.length)continue
		out.push({staff,clef,peers,heads:first.heads,stems:first.stems,edges:first.edges,masses:first.masses,
			rows:first.rows,direct:first.direct,shared:first.contacts.filter(i=>next.contacts.includes(i)),following:next.edges})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.staff===q.staff||p.stems.some(i=>q.stems.includes(i)))))
}
function candidates(input,im){
	return proposals(input.relations,openings(index(input),im,rasterTips,null,true))
}
module.exports={candidates,proposals}
function apply({relations:r},p){
	const source=p.members?'pen-prefix-chain':'pen-prefix'
	const prior=require('./pen-competing').retire(r,p)
	const members=(p.members||[p]).map(({edges,masses,rows})=>{
		const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
		const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>edges.includes(i))).map(t=>t.id)
		r.symbols.push({id,staff:p.staff,kind:'bemol',edges,masses,strokes,hypothesis:true,source})
		return {symbol:id,rows}
	})
	r.keyFragments.push({staff:p.staff,clef:p.clef,peers:p.peers,members,
		hypothesis:true,complete:null,key:null})
	r.signals.push({kind:'fragment-de-armură',source,symbol:members[0].symbol,staff:p.staff,staves:[p.staff],
		heads:[],stems:[],proof:p,prior,hypothesis:true,
		note:p.members?'Succesiune de contacte repetată după aceeași cheie. Tonalitatea și completitudinea rămân deschise.':'Primul semn repetă contactele unui bemol după aceeași cheie. Segmentarea restului și tonalitatea rămân deschise.'})
}
module.exports.apply=apply
