import { useQuery } from '@tanstack/react-query'
import { Building2, MailQuestion } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { AUTH_POINTS, LOGIN_PANEL } from '@/components/auth/authCopy'
import { SetupCards } from '@/components/auth/SetupCards'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { acceptStaffInvite, createMyBusiness, getAccountState } from '@/services'
import { STAFF_ROLE_LABELS, type BusinessSetup, type SessionContext, type StaffInvite } from '@/types'
import { firstName } from '@/utils/format'
import { errorMessage, notify } from '@/utils/toast'

/**
 * For someone who is signed in but has no business to open yet: either a
 * business has invited them (accept it here) or they can start their own.
 */
export default function JoinBusinessPage() {
  const { session, adopt, logout } = useAuth()
  const navigate = useNavigate()
  const account = useQuery({ queryKey: ['auth', 'account-state'], queryFn: getAccountState, staleTime: 0, gcTime: 0 })
  const [busy, setBusy] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [setup, setSetup] = useState<BusinessSetup | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)

  if (session && !busy) return <Navigate to={paths.dashboard} replace />
  if (!account.isLoading && !account.data) return <Navigate to={paths.login} replace />

  const open = (context: SessionContext, title: string, detail: string) => {
    adopt(context)
    navigate(paths.dashboard, { replace: true })
    notify.success(title, detail)
  }
  const accept = async (invite: StaffInvite) => {
    setBusy(invite.businessId)
    try {
      const context = await acceptStaffInvite(invite.businessId)
      open(context, `You have joined ${invite.businessName}`, `Welcome, ${firstName(context.user.fullName)}. You are signed in as ${STAFF_ROLE_LABELS[invite.role]}.`)
    } catch (error) {
      notify.error('Invitation not accepted', errorMessage(error))
      setBusy(null)
    }
  }
  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) { setNameError('Enter your business name'); document.getElementById('join-business')?.focus(); return }
    setBusy('create')
    try {
      const context = await createMyBusiness({ businessName: name, setup: setup ?? 'solo' })
      open(context, 'Account created!', `Welcome to Isowo, ${firstName(context.user.fullName)}.`)
    } catch (error) {
      notify.error('Business not created', errorMessage(error))
      setBusy(null)
    }
  }
  const leave = async () => { await logout(); navigate(paths.login, { replace: true }) }

  const invites = account.data?.invites ?? []
  return (
    <AuthLayout heading={LOGIN_PANEL.heading} lead={LOGIN_PANEL.lead} points={AUTH_POINTS}>
      <div className="mx-auto w-full max-w-[440px]">
        {account.isLoading ? (
          <div className="space-y-4" aria-busy><Skeleton className="mx-auto h-9 w-64" /><Skeleton className="h-24 w-full" /></div>
        ) : creating ? (
          <form onSubmit={create} noValidate>
            <h1 className="text-center text-[28px] font-bold leading-9 tracking-[-0.8px]">Start your own business</h1>
            <p className="mt-2 text-center text-[15px] text-muted-foreground">You will be its owner. You can add staff and stores later.</p>
            <FormField label="Business Name" htmlFor="join-business" error={nameError} className="mt-6">
              <Input id="join-business" fieldSize="lg" autoComplete="organization" placeholder="Your Business Name" value={name} invalid={Boolean(nameError)} onChange={(e) => { setName(e.target.value); setNameError(null) }} />
            </FormField>
            <p className="mb-2 mt-5 text-sm font-semibold">How is your business set up?</p>
            <SetupCards firstId="join-setup" value={setup} onChange={setSetup} />
            <Button type="submit" size="lg" className="mt-6 w-full" loading={busy === 'create'}>Create business</Button>
            <Button type="button" variant="ghost" className="mt-2 w-full" onClick={() => setCreating(false)}>Back</Button>
          </form>
        ) : (
          <>
            <span className="mx-auto flex size-14 items-center justify-center rounded-xl bg-primary-soft text-primary">{invites.length > 0 ? <Building2 className="size-6" /> : <MailQuestion className="size-6" />}</span>
            <h1 className="mt-5 text-center text-[28px] font-bold leading-9 tracking-[-0.8px]">{invites.length > 0 ? 'You have been invited' : 'No business to open yet'}</h1>
            <p className="mt-2 text-center text-[15px] text-muted-foreground">
              {invites.length > 0
                ? <>Accept to get your own login for the business. You are signed in as <strong className="break-all font-semibold text-foreground">{account.data?.email}</strong>.</>
                : <>No business has invited <strong className="break-all font-semibold text-foreground">{account.data?.email}</strong> yet. Ask the owner to add you under Staff with this exact email, then log in again.</>}
            </p>
            <ul className="mt-6 space-y-3">
              {invites.map((invite) => (
                <li key={invite.businessId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-card-border bg-card p-4">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold">{invite.businessName}</p>
                    <p className="text-[13px] text-muted-foreground">Invitation pending · {STAFF_ROLE_LABELS[invite.role]}</p>
                  </div>
                  <Button loading={busy === invite.businessId} disabled={busy !== null && busy !== invite.businessId} onClick={() => void accept(invite)}>Accept invitation</Button>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col gap-2">
              <Button variant="outline" size="lg" onClick={() => { setName(account.data?.pendingBusinessName ?? ''); setCreating(true) }}>Start my own business instead</Button>
              <Button variant="ghost" onClick={() => void leave()}>Log out</Button>
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  )
}
