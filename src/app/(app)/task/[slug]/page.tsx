'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import { TaskNameInput } from '@/components/layout/menu/save/NameInput'
import SaveMenu from '@/components/layout/menu/save/SaveMenu'
import Toolbar from '@/components/layout/menu/toolbar/Toolbar'
import TaskInterface from '@/components/layout/task/TaskInterface'

const Page = () => {
  const { status } = useAuth()

  if (status !== 'authed') return null

  return (
    <>
      <SaveMenu>
        <TaskNameInput/>
        <Toolbar/>
        <AuthMenu absolute={false}/>
      </SaveMenu>
      <TaskInterface/>
    </>
  )
}

export default Page
