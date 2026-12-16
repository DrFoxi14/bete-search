'use strict'
const fs=require('node:fs')
const {decodeGray}=require('../tools/muscima/png')
const {processPage}=require('./page-engine')
const {fromInk}=require('./page-ink')
const args=process.argv.slice(2)
if(args.length!==2&&args.length!==3)throw Error('node integral/page-cli.js page.png [ledger-fragments.json] output.json')
const dest=args.pop(),[png,graph]=args
if(fs.existsSync(dest))throw Error('Output already exists')
const im=decodeGray(png)
const result=processPage(graph?JSON.parse(fs.readFileSync(graph)):fromInk(im),im)
fs.writeFileSync(dest,JSON.stringify(result),{flag:'wx'})
