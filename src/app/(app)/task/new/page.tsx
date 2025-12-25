'use client'

import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import NameInput from '@/components/layout/menu/save/NameInput'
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