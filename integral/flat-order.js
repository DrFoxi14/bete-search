'use strict'
// Musical hypothesis. B flat is on the middle row in treble and
// one row lower in bass. E flat and A flat are in the flanking spaces.
function fragments(openings,count=3){
	const candidates=[]
	for(const {staff,clef,kind,marks} of openings){
		const row={'cheie-sol':2,'cheie-fa':3}[kind]
		if(row==null||marks.length<count)continue
		const [b,e,a]=marks
		if(b.right>=e.right||(count===3&&e.right>=a.right))continue
		const endsAt=(t,k)=>t.rows.at(-1)===k
		if(!endsAt(b,row)||!endsAt(e,row-1))continue
		if(!e.rows.includes(row-2))continue
		if(count===3&&(!endsAt(a,row+1)||!a.rows.includes(row)))continue
		const members=marks.slice(0,count),stems=members.flatMap(t=>t.stems),heads=members.flatMap(t=>t.heads)
		if(new Set(stems).size!==stems.length||new Set(heads).size!==heads.length)continue
		candidates.push({staff,clef,kind,members,stems,heads})
	}
	return candidates.flatMap(t=>{
		const peers=candidates.filter(q=>q.staff!==t.staff&&q.kind!==t.kind).map(q=>q.staff).sort((a,b)=>a-b)
		return peers.length?[{...t,peers}]:[]
	}).sort((a,b)=>a.staff-b.staff)
}
module.exports={fragments}
