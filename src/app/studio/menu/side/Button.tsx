import styles from './Button.module.css'

interface ButtonProps {
  children: React.ReactNode
}

export const Button = (props: ButtonProps) => {
  return (
    <button className={styles.button}>
      {props.children}
    </button>
  )
}

export const ButtonDivider = () => {
  return <div className={styles.buttonDivider}/>
}