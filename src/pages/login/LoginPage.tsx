import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import type { SyntheticEvent } from 'react'
import { Form } from 'react-aria-components'
import { ApiError } from '../../api/client'
import { currentUserQuery, login } from '../../api/user'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { Logo } from '../../components/Logo/Logo'
import { TextField } from '../../components/TextField/TextField'
import styles from './LoginPage.module.css'

// `next` is where to go after logging in (already checked to be a path inside this app)
export function LoginPage({ next }: { next: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()

  // useMutation gives us the pending and error state of the request for free
  const loginRequest = useMutation({
    mutationFn: login,
    onSuccess: async () => {
      await queryClient.fetchQuery({ ...currentUserQuery, staleTime: 0 }) // who is logged in now
      router.history.replace(next)
    },
  })

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    loginRequest.mutate({ username: String(form.get('username')), password: String(form.get('password')) })
  }

  const error = loginRequest.error instanceof ApiError ? loginRequest.error.message : loginRequest.error ? 'Something went wrong' : null

  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <div className={styles.brand}>
          <Logo size={22} />
          <span>Dashboard</span>
        </div>

        <Card title="Log in">
          <Form className={styles.form} onSubmit={submit}>
            <TextField name="username" label="Username" autoComplete="username" isRequired autoFocus />
            <TextField name="password" label="Password" type="password" autoComplete="current-password" isRequired />
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            <Button type="submit" variant="primary" isPending={loginRequest.isPending}>
              {loginRequest.isPending ? 'Logging in…' : 'Log in'}
            </Button>
          </Form>
        </Card>
      </div>
    </main>
  )
}
