'use client'

import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import Toolbar from '@/components/layout/menu/toolbar/Toolbar'
import SaveMenu from '@/components/layout/menu/top/SaveMenu'
import TaskInterface from '@/components/layout/task/TaskInterface'

const Page = () => {
  return (
    <>
      
      <SaveMenu>
        <Toolbar/>
        <AuthMenu absolute={false}/>
      </SaveMenu>
      <TaskInterface/>
    </>
  )
}

export default Page