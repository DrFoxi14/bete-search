'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r,g}=ctx
	for(const c of detect(ctx,im)){
		const {proof:p,head,staff,stem}=c,before={}
		const added=1+Math.max(...r.heads.map(q=>q.id))
		for(const [key,test] of [
			['heads',q=>q.id===head],['stems',q=>q.id===stem],
			['headStem',q=>q.stemId===stem],['signals',q=>q.heads?.includes(head)||q.stems?.includes(stem)]]){
			const list=r.links[key]||r[key]
			before[key]=[...list.entries()].filter(([,t])=>test(t))
			for(const [i] of before[key].slice().reverse())list.splice(i,1)
		}
		const heads=[head,added]
		for(const [i,id] of heads.entries()){
			const f=g.faces[p.faces[i]]
			const xs=f.runs.flatMap(([,a,b])=>[a,b]),ys=f.runs.map(([y])=>y)
			const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
			r.heads.splice(i?r.heads.length:before.heads[0][0],0,{id,x:f.x,y:f.y,face:f.id,staff,size:[extent(xs),extent(ys)],hollow:true,stems:[stem],
				hypothesis:true,alternatives:[],duration:null})
		}
		const source=before.stems[0][1]
		const contacts=p.ports.map(i=>[g.nodes[i].x,g.nodes[i].y])
		r.stems.splice(before.stems[0][0],0,{...source,heads,headContacts:contacts,hypothesis:true})
		r.links.headStem.splice(before.headStem[0][0],0,{stemId:stem,headId:head,hypothesis:true,contact:name})
		r.links.headStem.push({stemId:stem,headId:added,hypothesis:true,contact:name})
		r.signals.push({kind:'contururi-pe-tijă',heads,stems:[stem],before,proof:c,hypothesis:true,
			note:'Două contururi cu contacte distincte pe același traseu. Durate nedeterminate.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('shared-faces',advance)
