'use client'

import { RoutineNameInput } from '@/components/layout/menu/save/NameInput'
import SaveMenu from '@/components/layout/menu/save/SaveMenu'
import Toolbar from '@/components/layout/menu/toolbar/Toolbar'
import RoutineInterface from '@/components/layout/routine/RoutineInterface'

const Page = () => {
  return (
    <>
      <SaveMenu>
        <RoutineNameInput/>
        <Toolbar/>
      </SaveMenu>
      <RoutineInterface/>
    </>
  )
}

export default Page
