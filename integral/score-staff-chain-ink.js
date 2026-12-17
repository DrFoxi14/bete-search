'use strict'
const {walk}=require('./ink-side-walk')
// Rendering option for the evaluation view. Preserve each arm and
// represent the intervening ink separately, without duplicating either arm.
function render(base,trial,im){
	if(!trial.claims.length)return base
	const {res,relations:r}=base,g=res.graph,edges=g.edges.slice(),unexplained=r.unexplained.slice()
	let next=unexplained.reduce((m,t)=>Math.max(m,t.id),-1)+1
	const xy=i=>[g.nodes[i].x,g.nodes[i].y].map(Math.round)
	for(const q of trial.claims)for(const line of q.lines){
		const [a,b]=line.arms.map(t=>{
			const e=g.edges[t.edge]
			return e.a+e.b-t.tip
		})
		const points=walk(im,xy(a),xy(b))
		if(!points||points.length<2)continue
		const id=edges.length
		edges.push({id,a,b,points,lineIds:[],between:line.arms.map(t=>t.edge)})
		unexplained.push({id:next++,kind:'trăsătură',class:'linie-suplimentară',edges:[id],lineIds:[],
			ledgerHeads:line.heads,staves:[q.staff],hypothesis:true,source:'pen-staff-chain'})
	}
	return {...base,res:{...res,graph:{...g,edges}},relations:{...r,unexplained}}
}
module.exports={render}
