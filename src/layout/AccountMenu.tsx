import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleUser, LogOut } from 'lucide-react'
import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import { currentUserQuery, logoutMutation } from '../api/user'
import styles from './AccountMenu.module.css'

// The account button with its menu. For now the menu only logs out; Preferences, Account and
// Administration come later. React Aria handles opening/closing, keyboard use and focus.
export function AccountMenu() {
  const queryClient = useQueryClient()

  const logoutRequest = useMutation({
    ...logoutMutation,
    // Leads to the login page. Even if the request failed: this browser forgets the login.
    onSettled: () => queryClient.setQueryData(currentUserQuery.queryKey, null),
  })

  return (
    <MenuTrigger>
      <Button aria-label="Account" className={styles.trigger}>
        <CircleUser size={22} aria-hidden="true" />
      </Button>
      <Popover placement="bottom end" offset={8} className={styles.popover}>
        <Menu aria-label="Account" className={styles.menu}>
          {/* The route guard then shows the login page */}
          <MenuItem onAction={() => logoutRequest.mutate()} className={styles.item}>
            <LogOut size={16} aria-hidden="true" />
            <span>Log out</span>
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}
