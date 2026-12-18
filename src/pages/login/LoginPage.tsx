import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useEffect, type SyntheticEvent } from 'react'
import { Form } from 'react-aria-components'
import { ApiError } from '../../api/client'
import { currentUserQuery, loginMutation } from '../../api/user'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { CenteredPage } from '../../components/CenteredPage/CenteredPage'
import { TextField } from '../../components/TextField/TextField'
import styles from './LoginPage.module.css'

// `next` is where to go after logging in (already checked to be a path inside this app)
export function LoginPage({ next }: { next: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()

  // Access has ended (or there was none): nothing loaded before stays. Here and not where the session
  // ends, because by now the page that was using the data is gone.
  useEffect(() => {
    queryClient.removeQueries()
  }, [queryClient])

  // useMutation gives us the pending and error state of the request for free
  const loginRequest = useMutation({
    ...loginMutation,
    onSuccess: async () => {
      // staleTime 0: after a wrong password, "nobody" is cached
      await queryClient.fetchQuery({ ...currentUserQuery, staleTime: 0 })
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
    <CenteredPage>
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
    </CenteredPage>
  )
}
