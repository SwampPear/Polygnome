import styles from './Frosted.module.css'

interface IFrostedProps {
  children?: React.ReactNode
}

const Frosted = (props: IFrostedProps) => {
  return (
    <div className={styles.wrapper}>
      {props.children ?? ''}
    </div>
  )
}

export default Frosted