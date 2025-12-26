import styles from './Frosted.module.css'

interface FrostedProps {
  children?: React.ReactNode
}

const Frosted = (props: FrostedProps) => {
  return <div className={styles.wrapper}>{props.children}</div>
}

export default Frosted