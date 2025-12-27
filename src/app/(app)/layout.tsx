import SideMenu from '@/components/layout/menu/side/SideMenu';

const Layout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <main>
      <SideMenu/>
      {children}
    </main>
  )
}

export default Layout