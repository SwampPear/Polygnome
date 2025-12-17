import Menu from './menu/Menu'

const StudioLayout = (props: {
  children: React.ReactNode
}) => {
  return (
    <div>
      <aside>
        <Menu/>
      </aside>
      <main>
        {props.children}
      </main>
    </div>
  )
}

export default StudioLayout