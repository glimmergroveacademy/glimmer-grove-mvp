import '../src/styles.css'

export const metadata = {
  title: '拾光中文学校 | Glimmer Grove Academy',
  description: 'Enrollment, billing, class communication and media portal'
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
