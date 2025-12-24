'use client'

import AuthMenu from '@/components/layout/menu/AuthMenu'
import NameInput from '@/components/layout/menu/NameInput'
import TaskInterface from '@/components/layout/task/TaskInterface'

const Page = () => {
  return (
    <>
      <AuthMenu/>
      <NameInput/>
      <TaskInterface/>
    </>
  )
}

export default Page