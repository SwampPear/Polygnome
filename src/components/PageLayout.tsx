interface IPageLayoutProps {
  children: React.ReactNode;
}

const PageLayout = (props: IPageLayoutProps) => {
  return (
    <div>
      {props.children}
    </div>
  )
}

export default PageLayout