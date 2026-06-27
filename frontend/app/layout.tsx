export const metadata = {
  title: 'LinkR',
  description: 'Store your favourite Links',
  icon: '/logo.svg',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
