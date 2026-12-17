'use strict'
// Optional end-to-end test. Run with playwright-core available and the local server running.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
async function test(){
	const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true})
	try{
		const page=await browser.newPage({viewport:{width:1440,height:940}})
		const failures=[]
		page.on('pageerror',e=>failures.push(e.message))
		const text=id=>page.locator('#'+id).innerText()
		const finish=()=>page.waitForFunction(()=>document.querySelector('#run').textContent.startsWith('Reia'),null,{timeout:320000})
		const request=page.waitForRequest(r=>r.url().includes('/analyze?'))
		await page.goto('http://127.0.0.1:4317/?live=1')
		const bytes=(await request).postDataBuffer()
		const raw=require('../../tools/muscima/png').decodeGray('data/muscima-pp/images/CVC-MUSCIMA_W-40_N-19_D-ideal.png')
		assert(bytes.equals(Buffer.from(raw.v)),'V1 pixels changed in transit')
		const {regions,labels}=require('../white-map').mapPaper(raw)
		await page.locator('#white').click()
		await page.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Selectează o regiune'))
		assert((await text('info')).includes(regions.filter(r=>!r.border).length+' regiuni închise'))
		const rect=await page.locator('#paper').boundingBox()
		for(const border of [true,false]){
			const cell=regions.filter(r=>r.border===border).sort((a,b)=>b.area-a.area)[0]
			const k=labels.indexOf(cell.id)
			await page.mouse.click(rect.x+(k%raw.width+.5)*rect.width/raw.width,rect.y+(Math.floor(k/raw.width)+.5)*rect.height/raw.height)
			assert((await text('hint')).includes('Regiunea #'+cell.id+' · '),await text('hint'))
		}
		await page.locator('#overlay').click()
		await finish()
		assert.equal(await page.locator('#save').isEnabled(),true,await text('status'))
		console.log(await text('counter'),await text('delta'))
		await page.locator('#history').press('Home')
		assert.match(await text('frame'),/D5$/)
		await page.locator('#last').click()
		assert.match(await text('frame'),/review$/)
		const download=page.waitForEvent('download')
		await page.locator('#save').click()
		const evidence=JSON.parse(require('node:fs').readFileSync(await (await download).path()))
		assert.equal(evidence.reconstructed,false)
		const box=await page.locator('#paper').boundingBox()
		async function inspect(x,y,expected){
			await page.mouse.click(box.x+x*box.width/evidence.width,box.y+y*box.height/evidence.height)
			assert((await text('info')).includes(expected))
		}
		const head=evidence.graph.heads[0],sign=evidence.graph.signs.find(s=>s.paths[0]?.length)
		await inspect(head.x,head.y,'Cap #'+head.id)
		await inspect(...sign.paths[0][0],sign.kind)
		await page.locator('#inspectRow').click()
		assert.match(await text('info'),/Poziție condiționată/)
		assert(evidence.graph.paperRow.conditional&&!evidence.graph.paperRow.reconstructed)
		await page.locator('#sample').selectOption({value:String(require('../../data/muscima-pp/splits.json').waves.v1.pages.findIndex(p=>p.includes('W-01')))})
		await finish()
		assert(await page.locator('#save').isEnabled(),await text('status'))
		const inspectRow=page.locator('#inspectRow')
		const count=Number((await inspectRow.innerText()).match(/\d+/)[0])
		let found=false
		for(let i=0;i<count;i++){
			await inspectRow.click()
			if((await text('info')).includes('Contactele liniei')){found=true;break}
		}
		assert(found)
		await page.locator('#inspectSpace').click()
		assert.match(await text('info'),/hârtia liberă/)
		await page.locator('#inspectWhite').click()
		await page.waitForFunction(()=>document.querySelector('#info').textContent.includes('Vezi legăturile'))
		await page.locator('#overlay').click()
		assert.match(await text('info'),/regiunea albă/)
		await page.locator('#sample').selectOption({value:String(require('../../data/muscima-pp/splits.json').waves.v1.pages.findIndex(p=>p.includes('W-45')))})
		await finish()
		for(const [id,message] of [['inspectSpace','Patru contacte'],['inspectRow','Tija se termină']]){
			const button=page.locator('#'+id)
			const n=Number((await button.innerText()).match(/\d+/)[0])
			for(let i=0;i<n;i++){
				await button.click()
				if((await text('info')).includes(message))break
			}
			assert((await text('info')).includes(message))
		}
		await page.locator('#sample').selectOption({value:String(require('../../data/muscima-pp/splits.json').waves.v1.pages.findIndex(p=>p.includes('W-07')))})
		await finish()
		await page.locator('#inspectWhite').click()
		await page.waitForFunction(()=>document.querySelector('#info').textContent.includes('Vezi legăturile'))
		await page.locator('#overlay').click()
		assert.match(await text('info'),/capăt liber/)
		async function inspectBand(message){
			const button=page.locator('#inspectWhite')
			const n=Number((await button.innerText()).match(/\d+/)[0])
			for(let i=0;i<n;i++){
				await button.click()
				await page.locator('#overlay').click()
				if((await text('info')).includes(message))return
			}
			assert.fail(message)
		}
		await inspectBand('traversează linia')
		await page.locator('#sample').selectOption({value:String(require('../../data/muscima-pp/splits.json').waves.v1.pages.findIndex(p=>p.includes('W-04')))})
		await finish()
		await inspectBand('Insula roz')
		await page.locator('#sample').selectOption({value:String(require('../../data/muscima-pp/splits.json').waves.v1.pages.findIndex(p=>p.includes('W-37')))})
		await finish()
		await page.locator('#inspectWhite').click()
		await page.waitForFunction(()=>document.querySelector('#info').textContent.includes('Portocaliu'))
		const colors=await page.evaluate(()=>{
			const c=document.querySelector('#sheet'),v=c.getContext('2d').getImageData(0,0,c.width,c.height).data
			let green=0,orange=0
			for(let i=0;i<v.length;i+=4){
				if(v[i]===255&&v[i+1]===175&&v[i+2]===115)orange++
				if(v[i]===35&&v[i+1]===217&&v[i+2]===172)green++
			}
			return {orange,green}
		})
		assert(colors.orange&&colors.green)
		await page.locator('#overlay').click()
		assert.match(await text('info'),/Asocierea rămâne neverificată/)
		const [blank,example]=await page.evaluate(()=>{
			const canvas=document.createElement('canvas')
			canvas.width=1800
			canvas.height=700
			const a=canvas.getContext('2d')
			a.fillStyle='white'
			a.fillRect(0,0,1800,700)
			const blank='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAAAAADmVT4XAAAAWUlEQVR4nO3OIQEAAAACIP+f1hkWWEB6FgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBgXdgvpjDshP6Qm4AAAAASUVORK5CYII='
			a.lineWidth=4
			for(let j=0;j<5;j++){
				a.beginPath()
				a.moveTo(100,300+j*32)
				a.lineTo(1700,300+j*32)
				a.stroke()
			}
			a.fillStyle='black'
			for(let i=0;i<6;i++){
				const x=260+i*240,y=396-i*16
				a.beginPath()
				a.ellipse(x,y,21,15,-.4,0,Math.PI*2)
				a.fill()
				a.fillRect(x+17,y-135,4,135)
				if(i%2===0){
					a.lineWidth=7
					a.beginPath()
					a.moveTo(x+19,y-135)
					a.lineTo(x+259,y-151)
					a.stroke()
				}
			}
			return [blank,canvas.toDataURL()]
		})
		for(const image of [example,blank]){
			await page.locator('#file').setInputFiles({name:'nou.png',mimeType:'image/png',buffer:Buffer.from(image.split(',')[1],'base64')})
			await page.locator('#run').click()
			await finish()
			console.log(await text('status'))
			if(image===blank){
				assert.match(await text('status'),/uniformă/)
				assert(await page.locator('#save').isDisabled())
				assert.equal(await text('headsCount'),'–')
			}else{
				assert.deepEqual(await Promise.all(['headsCount','stemsCount','beamsCount'].map(text)),['6','6','3'])
			}
		}
		assert.deepEqual(failures,[])
	}finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
