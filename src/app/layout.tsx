import { AuthProvider } from '@/components/auth/AuthProvider'
import type { Metadata } from 'next'
import { DM_Sans, Poppins } from 'next/font/google'
import './globals.css'
import Menu from './menu/Menu'

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap'
})

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap'
})

export const metadata: Metadata = {
  title: "Polygnomic",
  description: "TODO: replace description, add more meta",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${dmSans.variable} ${poppins.variable}`}>
        <AuthProvider>
          <aside>
            <Menu/>
          </aside>
          <main>
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  )
}