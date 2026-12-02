import { useState } from 'react'
import { BusinessTab } from '@/components/dashboard/BusinessTab'
import { PersonalTab } from '@/components/dashboard/PersonalTab'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export default function DashboardPage() {
  const [tab, setTab] = useState('business')
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="mb-5">
        <TabsTrigger value="business">Business</TabsTrigger>
        <TabsTrigger value="personal">Personal</TabsTrigger>
      </TabsList>
      <TabsContent value="business"><BusinessTab /></TabsContent>
      <TabsContent value="personal"><PersonalTab /></TabsContent>
    </Tabs>
  )
}
