import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/hooks/useAuth'
import { ThemeProvider, useTheme } from '@/hooks/useTheme'
import { router } from '@/navigation/router'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
})

/** Bottom-right toasts: a bold title with one line of detail beneath. */
function Toasts() {
  const { resolved } = useTheme()
  return (
    <Toaster
      position="bottom-right"
      theme={resolved}
      duration={4500}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: 'flex w-full items-start gap-3 rounded-xl border border-card-border bg-popover px-5 py-4 text-foreground shadow-[0_12px_32px_rgba(23,17,43,0.16)] sm:w-[356px]',
          title: 'text-[15px] font-semibold leading-5',
          description: 'mt-1 text-sm leading-5 text-foreground/85',
          error: 'border-destructive/40',
          icon: 'mt-0.5 text-destructive dark:text-red-300',
        },
      }}
    />
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={250}>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
          <Toasts />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
