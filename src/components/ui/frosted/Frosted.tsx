import styles from './Frosted.module.css'

interface FrostedProps {
  children?: React.ReactNode
  className?: string
}

const Frosted = (props: FrostedProps) => {
  const cn = [styles.wrapper, props.className].filter(Boolean).join(' ')
  return <div className={cn}>{props.children}</div>
}

export default Frosted
