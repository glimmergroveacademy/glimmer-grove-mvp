import '../src/styles.css'

export const metadata = {
  title: '拾光中文学校 | Glimmer Grove Academy',
  description: '课程报名、账单付款、家校沟通与作业管理平台'
}
if(process.env.NEXT_PUBLIC_APP_ENV==='qa')metadata.robots={index:false,follow:false,nocache:true}

export const viewport = {
  themeColor: '#173f36',
  width: 'device-width',
  initialScale: 1
}

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{process.env.NEXT_PUBLIC_APP_ENV==='qa' && <aside className="qa-environment-banner" role="status">QA 测试环境 · 数据与正式版独立 · 请勿真实付款 · 不发送正式邮件</aside>}{children}</body>
    </html>
  )
}
