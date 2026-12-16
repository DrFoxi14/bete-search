'use strict'
// Treble F on the first row, C in the space between the next two.
// This repeated pattern supports a fragment only. It cannot determine a key.
function repeated(starts){
	const candidates=[]
	for(const {staff,clef,kind,marks} of starts){
		if(kind!=='cheie-sol'||marks.length!==2)continue
		const [f,c]=marks
		if(f.right>=c.left||f.rows.join()!=='0'||c.rows.join()!=='1,2')continue
		if(marks.some(t=>!t.faces.length||!t.forks.length))continue
		const stems=marks.flatMap(t=>t.stems),heads=marks.flatMap(t=>t.heads)
		if(new Set(stems).size!==stems.length||new Set(heads).size!==heads.length)continue
		candidates.push({staff,clef,kind,members:marks,stems,heads,accidental:'diez'})
	}
	return candidates.flatMap(t=>{
		const peers=candidates.filter(q=>q.staff!==t.staff).map(q=>q.staff).sort((a,b)=>a-b)
		return peers.length?[{...t,peers}]:[]
	}).sort((a,b)=>a.staff-b.staff)
}
module.exports={repeated}
