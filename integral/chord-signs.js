'use strict'
const {evidence}=require('./beam-lanes')
const one=a=>a.length===1?a[0]:undefined
const axis=d=>p=>p.x*d[0]+p.y*d[1]
const has=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)

// Match a whole accidental column to one chord. Every assignment needs
// an actual staff edge to the head mass and a distinct place in the order.
function chordSigns(ctx,im){
	const {g,r,rows}=ctx,{byId,incident,ink,valid}=evidence(ctx,im)
	const U=axis(r.frame.d),V=axis(r.frame.n)
	const signs=r.symbols.filter(t=>['diez','becar','becar-sau-diez'].includes(t.kind)&&t.edges?.length).map(t=>{
		const nodes=new Set([...t.edges.flatMap(i=>[byId.get(i).a,byId.get(i).b]),...(t.masses||[]).flatMap(i=>g.masses[i].nodes)])
		const us=[...nodes].map(i=>U(g.nodes[i]))
		return {id:t.id,staff:t.staff,nodes,left:Math.min(...us),right:Math.max(...us)}
	})
	const results=[]
	for(const s of r.stems){
		if(!s.heads.length)continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id)).sort((a,b)=>V(a)-V(b))
		if(hs.length!==s.heads.length||hs.some((h,i)=>h.staff!==s.staff||one(h.stems)!==s.id||i&&V(h)===V(hs[i-1])))continue
		const start=Math.min(...hs.map(U)),end=Math.max(...hs.map(U))
		const rest=r.heads.filter(h=>h.staff===s.staff&&!s.heads.includes(h.id))
		if(rest.some(h=>U(h)>=start&&U(h)<=end))continue
		const prior=rest.filter(h=>U(h)<start).sort((a,b)=>U(a)-U(b)).at(-1)
		if(!prior||!prior.stems.length||r.barlines.some(b=>b.staves?.includes(s.staff)&&b.U>=U(prior)&&b.U<=end))continue
		// A cross-staff or disputed predecessor cannot establish that the
		// opening signature has ended on this staff.
		if(prior.stems.some(id=>!r.stems.some(t=>t.id===id&&t.staff===s.staff&&t.heads.includes(prior.id))))continue
		if(r.signals.some(t=>t.kind==='portativ-ambiguu'&&
			(t.heads?.includes(prior.id)||t.stems?.some(id=>prior.stems.includes(id)))))continue
		const marks=signs.filter(t=>t.staff===s.staff&&t.right>U(prior)&&t.left<start)
		if(r.keyFragments.some(f=>f.members.some(t=>marks.some(z=>z.id===t.symbol))))continue
		if(marks.length!==hs.length||marks.some(t=>t.left<=U(prior)||t.right>=start))continue
		const options=hs.map(h=>{
			const m=one(g.masses.filter(t=>has(t,h)))
			if(!m||hs.some(q=>q!==h&&has(m,q)))return []
			const choices=[]
			for(const node of m.nodes)for(const e of incident[node]){
				const v=e.a===node?e.b:e.a
				if(!e.lineIds.some(i=>rows.get(i)?.startsWith(s.staff+'/')&&ink(i).includes(e))||!valid([e]))continue
				for(const t of marks){
					if(!t.nodes.has(v)||t.nodes.has(node))continue
					if(r.links.accidentalHead.some(l=>(l.head===h.id||l.symbol===t.id)&&(l.head!==h.id||l.symbol!==t.id)))continue
					choices.push({head:h.id,symbol:t.id,contact:{node,mass:m.id,edge:e.id,signNode:v}})
				}
			}
			return marks.flatMap(t=>{
				const contacts=choices.filter(q=>q.symbol===t.id).map(q=>q.contact).sort((a,b)=>a.edge-b.edge)
				return contacts.length?[{head:h.id,symbol:t.id,contacts}]:[]
			})
		})
		const solutions=[]
		function match(path){
			if(solutions.length>1)return
			if(path.length===hs.length){solutions.push(path);return}
			for(const q of options[path.length]){
				if(path.some(t=>t.symbol===q.symbol||t.contacts.some(a=>q.contacts.some(b=>a.edge===b.edge))))continue
				if(path.length&&path.at(-1).contacts.some(a=>q.contacts.some(b=>V(g.nodes[a.signNode])>=V(g.nodes[b.signNode]))))continue
				match([...path,q])
			}
		}
		match([])
		const links=one(solutions)
		if(!links||links.every(t=>r.links.accidentalHead.some(l=>l.symbol===t.symbol)))continue
		results.push({stem:s.id,staff:s.staff,prior:prior.stems,links})
	}
	return results.filter(t=>!results.some(q=>q!==t&&q.links.some(l=>t.links.some(z=>z.symbol===l.symbol)))).sort((a,b)=>a.stem-b.stem)
}
module.exports={chordSigns}
