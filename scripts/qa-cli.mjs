import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
const versions={supabase:'3.5.0',vercel:'67.0.0'}
export function runTool(name,args,{input,cwd=process.cwd()}={}) {
 const supplied=process.env[name.toUpperCase()+'_CLI_JS']
 const npm=process.env.npm_execpath
 let command,parameters
 if(supplied&&existsSync(supplied)){command=process.execPath;parameters=[supplied,...args]}
 else if(npm){command=process.execPath;parameters=[npm,'exec','--yes','--package',`${name}@${versions[name]}`,'--',name,...args]}
 else throw Error(`Run this command with npm, or set ${name.toUpperCase()}_CLI_JS to the official installed CLI`)
 const r=spawnSync(command,parameters,{cwd,input,encoding:'utf8',maxBuffer:32e6})
 if(r.status!==0)throw Error(`${name} command failed: ${r.stderr||'see provider dashboard'}`)
 return r.stdout
}
