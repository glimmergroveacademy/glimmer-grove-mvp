import {readdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
export function qaManifest() {
 return Object.fromEntries(readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort().map(f=>[f,createHash('sha256').update(readFileSync('supabase/migrations/'+f,'utf8').replaceAll('\r\n','\n')).digest('hex')]))
}
