import { AuthProvider } from '@/components/auth/AuthProvider'
import type { Metadata } from 'next'
import { DM_Sans, Poppins } from 'next/font/google'
import './globals.css'

// fonts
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

// metadata
export const metadata: Metadata = {
  title: "Polygnomic",
  description: "TODO: replace description, add more meta",
  icons: {
    icon: [
      { url: 'https://dcp8njs55e7tt.cloudfront.net/favicon/favicon.ico' }
    ],
    apple: 'https://dcp8njs55e7tt.cloudfront.net/favicon/apple-touch-icon.png'
  }
}

const Layout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <html lang="en">
      <body className={`${dmSans.variable} ${poppins.variable}`}>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}

export default Layout