import {execFileSync,spawnSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import path from 'node:path'
import {environmentProjects} from '../src/environmentPolicy.js'
import {runTool} from './qa-cli.mjs'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
if(git('branch','--show-current')!=='qa')throw Error('QA deployment requires the qa branch')
if(git('status','--porcelain'))throw Error('Commit the reviewed QA changes before deploying')
const project=JSON.parse(runTool('vercel',['api','/v9/projects/glimmer-grove-qa','--scope','glimmergroveacademy']))
if(project.id!==environmentProjects.qa.vercel || project.ssoProtection?.deploymentType!=='all')throw Error('QA project or access protection does not match; refusing deployment')
execFileSync(process.execPath,['scripts/apply-qa-migrations.mjs'],{stdio:'inherit',env:process.env})
const sha=git('rev-parse','HEAD'),name='qa-release-'+sha.slice(0,8)+'-'+Date.now(),dir=path.resolve('tmp',name),zip=path.resolve('tmp',name+'.zip')
mkdirSync(dir,{recursive:true});execFileSync('git',['archive','--format=zip','--output='+zip,'HEAD'])
const quoted=s=>"'"+s.replaceAll("'","''")+"'"
const unzip=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`Expand-Archive -LiteralPath ${quoted(zip)} -DestinationPath ${quoted(dir)}`],{encoding:'utf8'})
if(unzip.status!==0)throw Error('Could not prepare committed QA source')
mkdirSync(path.join(dir,'.vercel'));writeFileSync(path.join(dir,'.vercel/project.json'),JSON.stringify({projectId:environmentProjects.qa.vercel,orgId:'team_CSLIRrJ3oApvBX7N5unWfD7u',projectName:'glimmer-grove-qa'}))
writeFileSync(path.join(dir,'.vercelignore'),'.next-admin/\n.next/\nnode_modules/\n.env\n.env.*\ntmp/\noutput/\n')
console.log(runTool('vercel',['--prod','--yes','--scope','glimmergroveacademy','--meta','githubCommitSha='+sha,'--meta','githubCommitRef=qa','--meta','githubCommitOrg=glimmergroveacademy','--meta','githubCommitRepo=glimmer-grove-mvp'],{cwd:dir}))
