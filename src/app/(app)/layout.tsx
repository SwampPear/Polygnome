import './globals.css';
import Menu from './menu/Menu';



export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <aside>
        <Menu/>
      </aside>
      <main>
        {children}
      </main>
    </>
  )
}