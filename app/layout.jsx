import '../src/styles.css'

export const metadata = {
  title: '拾光中文学校 | Glimmer Grove Academy',
  description: '课程报名、账单付款、家校沟通与作业管理平台'
}

export const viewport = {
  themeColor: '#173f36',
  width: 'device-width',
  initialScale: 1
}

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
