import Menu from './menu/Menu';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <main>
      <Menu/>
      {children}
    </main>
  )
}