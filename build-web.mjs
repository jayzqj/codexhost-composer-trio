import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const file=readFileSync('desktop.js','utf8').trim()
if(!file.startsWith('define({activate(api){')||!file.endsWith('}})'))throw Error('unexpected desktop wrapper')
mkdirSync('web',{recursive:true})
writeFileSync('web/index.mjs','// Generated from desktop.js by build-web.mjs\nexport function activate(api){'+file.slice('define({activate(api){'.length,-3)+'}\n')