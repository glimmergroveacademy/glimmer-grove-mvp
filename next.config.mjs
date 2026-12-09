import {assertEnvironmentIsolation} from './src/environmentPolicy.js'
assertEnvironmentIsolation(process.env)
const nextConfig = {
  allowedDevOrigins: ['127.0.0.1', '127.0.0.1:4174', 'localhost:4174'],
  distDir: process.env.NEXT_PUBLIC_DEFAULT_ROLE === 'admin' ? '.next-admin' : '.next',
  agentRules: false,
  serverExternalPackages: ['pdfkit'],
  outputFileTracingIncludes: {'/api/invoice-email': ['./assets/fonts/*','./public/glimmerlogo.png'],'/api/invoice-versions':['./assets/fonts/*','./public/glimmerlogo.png']},
};

export default nextConfig;
