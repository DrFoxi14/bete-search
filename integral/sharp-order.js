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

// A first sharp may have its two strokes merged. Retain the alternative
// explicitly and require the same opening on a different treble staff.
function single(starts){
	const candidates=starts.filter(t=>t.kind==='cheie-sol'&&t.marks[0].rows.includes(0)&&t.marks[0].rows.includes(1))
	return candidates.flatMap(({staff,clef,kind,marks})=>{
		const peers=candidates.filter(q=>q.staff!==staff&&q.marks[0].stems.length===2).map(q=>q.staff).sort((a,b)=>a-b)
		const [{stems,heads}]=marks
		return peers.length?[{staff,clef,kind,members:marks,stems,heads,peers,accidental:'diez'}]:[]
	}).sort((a,b)=>a.staff-b.staff)
}
module.exports={repeated,single}
