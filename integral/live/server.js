'use strict'
const fs=require('node:fs')
const path=require('node:path')
const http=require('node:http')
const {spawn,execFile}=require('node:child_process')
process.chdir(path.resolve(__dirname,'../..'))
const pages=require('../../data/muscima-pp/splits.json').waves.v1.pages
const host='127.0.0.1:4317',url='http://'+host
const types={'/white-ui.js':'text/javascript','/white-map.js':'text/javascript','/white-worker.js':'text/javascript','/':'text/html','/ui.js':'text/javascript','/style.css':'text/css'}
const when=process.argv[2]
const due=Date.parse(when)
const marker='data/int-results/demo-open-'+due
let active=null
function schedule(){
	if(!when||fs.existsSync(marker))return
	const delay=due-Date.now()
	if(delay>0)return setTimeout(schedule,Math.min(5000,delay))
	if(delay< -3600000)return
	execFile('/usr/bin/open',[url+'/?live=1'],err=>{
		if(err)return setTimeout(schedule,10000)
		fs.writeFileSync(marker,new Date().toISOString())
	})
}
if(when&&!Number.isFinite(due))throw Error('Use an ISO timestamp')
const server=http.createServer(async(req,res)=>{
	res.setHeader('Cache-Control','no-store')
	res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
	res.setHeader('X-Content-Type-Options','nosniff')
	const error=(status,msg)=>{res.statusCode=status;res.end(msg)}
	try{
		if(req.headers.host!==host||req.headers.origin&&req.headers.origin!==url)return error(403,'Acces local')
		const {pathname:p,searchParams:s}=new URL(req.url,url)
		if(req.method==='GET'){
			if(p==='/health'||p==='/samples'){
				res.setHeader('Content-Type','application/json')
				return res.end(JSON.stringify(p==='/samples'?pages:{when,opened:fs.existsSync(marker),busy:!!active}))
			}
			if(Object.hasOwn(types,p)){
				res.setHeader('Content-Type',types[p]+'; charset=utf-8')
				return res.end(fs.readFileSync(path.join(__dirname,p==='/'?'index.html':p==='/white-map.js'?'../white-map.js':p)))
			}
			if(/^\/sample\/\d+$/.test(p)&&pages[+p.slice(8)]){
				res.setHeader('Content-Type','image/png')
				return res.end(fs.readFileSync('data/muscima-pp/images/'+pages[+p.slice(8)]+'.png'))
			}
			return error(404,'Lipsește')
		}
		if(req.method!=='POST'||req.headers['x-idsr']!=='local'||!['/pdf','/analyze'].includes(p))return error(403,'Acces local')
		const pdf=p==='/pdf',page=Number(s.get('page')),w=Number(s.get('w')),h=Number(s.get('h'))
		const size=Number(req.headers['content-length'])
		if(!Number.isInteger(size)||size<=0||size>32000000)return error(413,'Maximum 32 MB.')
		if(pdf?!(Number.isSafeInteger(page)&&page>=1&&page<=9999):
			!([w,h].every(n=>Number.isSafeInteger(n)&&n>0&&n<=16000)&&w*h===size&&size<=16000000))
			return error(400,'Verifică numărul paginii sau dimensiunile imaginii (maximum 16 MP).')
		if(active)return error(409,'Motorul lucrează deja. Încearcă din nou peste câteva secunde.')
		const args=pdf?['-f',page,'-l',page,'-singlefile','-scale-to','3400','-png','-']:
			['integral/live/worker.js',w,h]
		const worker=active=spawn(pdf?'/opt/homebrew/bin/pdftoppm':process.execPath,args,{detached:true})
		const stop=()=>{if(worker.pid&&worker===active)try{process.kill(-worker.pid,'SIGKILL')}catch{}}
		const timer=setTimeout(stop,pdf?30000:300000)
		res.on('close',stop)
		worker.stdin.on('error',()=>{})
		worker.on('error',()=>{if(!res.headersSent)error(500,'Procesul nu poate porni.')})
		worker.stderr.on('data',b=>{if(!pdf)console.error(b.toString().slice(0,800))})
		res.setHeader('Content-Type',pdf?'image/png':'application/x-ndjson')
		if(!pdf)res.flushHeaders()
		req.pipe(worker.stdin)
		worker.stdout.pipe(res,{end:false})
		worker.on('close',code=>{
			clearTimeout(timer)
			active=null
			if(res.destroyed||res.writableEnded)return
			if(pdf&&!res.headersSent)return error(422,'Pagina PDF nu poate fi deschisă.')
			if(code===null&&!pdf)res.write('\n{"error":"Proces întrerupt. Analiză incompletă."}\n')
			res.end()
		})
	}catch{if(!res.headersSent)error(500,'Eroare locală.');else res.destroy()}
})
server.listen(4317,'127.0.0.1',()=>{console.log(url,when);schedule()})
