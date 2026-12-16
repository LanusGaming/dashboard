import { CircleUser, LogOut } from 'lucide-react'
import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import { logout } from '../api/auth'
import styles from './AccountMenu.module.css'

// The account button with its menu. For now the menu only logs out; Preferences, Account and
// Administration come later. React Aria handles opening/closing, keyboard use and focus.
export function AccountMenu() {
  return (
    <MenuTrigger>
      <Button aria-label="Account" className={styles.trigger}>
        <CircleUser size={22} aria-hidden="true" />
      </Button>
      <Popover placement="bottom end" offset={8} className={styles.popover}>
        <Menu aria-label="Account" className={styles.menu}>
          {/* Logging out is all this does: the route guard then shows the login page */}
          <MenuItem onAction={() => void logout()} className={styles.item}>
            <LogOut size={16} aria-hidden="true" />
            <span>Log out</span>
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}
