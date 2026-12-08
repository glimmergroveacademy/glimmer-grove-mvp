const nextConfig = {
  allowedDevOrigins: ['127.0.0.1', '127.0.0.1:4174', 'localhost:4174'],
  distDir: process.env.NEXT_PUBLIC_DEFAULT_ROLE === 'admin' ? '.next-admin' : '.next',
  agentRules: false,
  serverExternalPackages: ['pdfkit'],
  outputFileTracingIncludes: {'/api/invoice-email': ['./assets/fonts/*']},
};

export default nextConfig;
