'use strict'
// Extend a dot reading from one chord member only when every
// column has a separate free witness on the same side as the new head.
function columns({g,r},h,s,masses,claimed,U,separate=false){
	if(s.heads.length!==2)return
	const peer=r.heads.find(q=>q.id!==h.id&&s.heads.includes(q.id))
	if(!peer||peer.staff!==h.staff||peer.stems.length!==1||peer.stems[0]!==s.id)return
	const signals=r.signals.filter(t=>t.kind==='punct-ambiguu'&&
		(t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i))))
	if(signals.length!==1)return
	const [a]=signals
	if(a.heads.length!==1||a.heads[0]!==peer.id||(separate?a.dots!==1:a.dots<2)||a.items.length!==a.dots)return
	const base=a.items.map(t=>t.kind==='masă'&&masses.find(m=>m.id===t.id))
	if(!base.every(Boolean)||new Set(base).size!==base.length)return
	if(base.some(m=>r.symbols.some(t=>t.masses?.includes(m.id))||
		r.signals.some(t=>t!==a&&t.items?.some(i=>i.kind==='masă'&&i.id===m.id))||
		r.heads.some(q=>q.x===m.x&&q.y===m.y)))return
	const left=Math.max(U(h),U(peer))
	const stop=Math.min(...r.heads.filter(q=>q.staff===h.staff&&q!==peer&&q!==h&&U(q)>=Math.min(U(h),U(peer))).map(U),
		...r.barlines.filter(t=>t.staves.includes(h.staff)&&t.U>=Math.min(U(h),U(peer))).map(t=>t.U))
	if(!Number.isFinite(stop)||base.some(m=>U(m)<=left||U(m)>=stop))return
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const rows=r.staves.flatMap(t=>t.rows)
	const band=p=>rows.filter(l=>V(p)>l.a+l.b*U(p)).length
	if((band(h)!==band(peer))!==separate||!base.every(m=>band(m)===band(peer)))return
	const other=masses.filter(m=>left<U(m)&&U(m)<stop&&band(m)===band(h)&&!base.includes(m))
	if(other.length!==base.length||other.some(m=>claimed.has(m.id)||r.heads.some(q=>q.x===m.x&&q.y===m.y)))return
	const order=(a,b)=>U(a)-U(b)
	base.sort(order)
	other.sort(order)
	for(const [i,m] of other.entries()){
		if((V(h)-V(peer))*(V(m)-V(base[i]))<=0)return
		if(i&&Math.min(U(m),U(base[i]))<=Math.max(U(other[i-1]),U(base[i-1])))return
	}
	return {head:h.id,stem:s.id,staff:h.staff,peer:peer.id,base:base.map(m=>m.id),masses:other.map(m=>m.id),left,stop}
}
module.exports={columns}
