import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { paths } from '@/navigation/paths'

export default function NotFoundPage({ inApp = false }: { inApp?: boolean }) {
  return (
    <div className={inApp ? '' : 'flex min-h-dvh items-center justify-center'}>
      <EmptyState
        icon={Compass}
        title="That page does not exist"
        description="The link may be old, or the address may have a typo."
        action={<Button asChild><Link to={inApp ? paths.dashboard : paths.home}>{inApp ? 'Back to Dashboard' : 'Back to the home page'}</Link></Button>}
      />
    </div>
  )
}
