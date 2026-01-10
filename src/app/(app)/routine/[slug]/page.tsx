'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import { RoutineNameInput } from '@/components/layout/menu/save/NameInput'
import SaveMenu from '@/components/layout/menu/save/SaveMenu'
import Toolbar from '@/components/layout/menu/toolbar/Toolbar'
import RoutineInterface from '@/components/layout/routine/RoutineInterface'

const Page = () => {
  const { status } = useAuth()

  if (status !== 'authed') return null

  return (
    <>
      <SaveMenu>
        <RoutineNameInput/>
        <Toolbar/>
        <AuthMenu absolute={false}/>
      </SaveMenu>
      <RoutineInterface/>
    </>
  )
}

export default Page
