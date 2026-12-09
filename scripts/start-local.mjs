import {spawn} from 'node:child_process'
import {localDevelopmentEnvironment} from '../src/environmentPolicy.js'
const env=localDevelopmentEnvironment(process.env,process.argv.includes('--admin'))
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','-p',process.argv.includes('--admin')?'4174':'4173'],{stdio:'inherit',env})
child.on('exit',code=>process.exit(code??1))
