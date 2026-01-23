import SideMenu from '@/components/layout/menu/side/SideMenu'
import type { Metadata } from 'next'
import { DM_Sans, Poppins } from 'next/font/google'
import './globals.css'

const dmSans = DM_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-sans'
})

const poppins = Poppins({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-poppins',
  weight: ['400', '500', '600', '700']
})

export const metadata: Metadata = {
  title: {
    default: 'Polygnomic',
    template: '%s · Polygnomic'
  },
  description: 'Local-first desktop application',
  applicationName: 'Polygnomic',
  viewport: 'width=device-width, initial-scale=1',
  icons: {
    icon: '/favicon.ico'
  }
}

export default function RootLayout ({
  children
}: {
  children: React.ReactNode
}) {
  return (
    <html lang='en'>
      <body className={`${dmSans.variable} ${poppins.variable}`}>
        <main>
          <SideMenu />
          {children}
        </main>
      </body>
    </html>
  )
}
