import {assertEnvironmentIsolation,isQaEnvironment} from '../src/environmentPolicy.js'
import {qaManifest} from './qa-manifest.mjs'
if(isQaEnvironment(process.env)) {
 assertEnvironmentIsolation(process.env)
 const r=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+'/rest/v1/rpc/qa_verify_schema',{method:'POST',headers:{apikey:process.env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+process.env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_migrations:qaManifest()})})
 if(!r.ok||await r.json()!==true)throw Error('QA database migrations are missing or differ from this commit. Run npm run db:qa before deploying.')
 console.log('QA database migrations verified; production database was not accessed.')
}
