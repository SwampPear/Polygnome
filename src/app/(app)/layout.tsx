import SideMenu from '@/components/layout/menu/SideMenu';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <main>
      <SideMenu/>
      {children}
    </main>
  )
}