'use strict'

// Musical hypotheses only. Neither a peer nor a prefix proves completeness.
function fragments(headers){
	const openings=[]
	for(const h of headers){
		const [first,second]=h.marks
		if(!first)continue
		const possible=first.rows.filter(i=>first.bands.includes(i)&&first.bands.includes(i+1))
		if(possible.length!==1)continue
		const [row]=possible
		const expected={'cheie-sol':0,'cheie-fa':1}
		if(h.clef&&expected[h.clef.kind]!==row)continue
		if(second&&!second.bands.includes(row+2))continue
		openings.push({...h,row})
	}
	return openings.flatMap(h=>{
		const peers=openings.filter(p=>p.staff!==h.staff&&
			(p.row===h.row||Boolean(h.clef&&p.clef))).map(p=>p.staff)
		if(!peers.length&&h.marks.length===1)return []
		return [{staff:h.staff,clef:h.clef?.id??null,row:h.row,peers,
			members:h.marks.slice(0,2),hypothesis:true,complete:null,key:null}]
	})
}
module.exports={fragments}
