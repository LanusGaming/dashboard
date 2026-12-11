import {
  Button,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
} from 'react-aria-components'
import styles from './Select.module.css'

export type SelectOption<K extends string> = { id: K; name: string }

export type SelectProps<K extends string> = {
  label: string
  options: readonly SelectOption<K>[]
  value: K
  onChange: (value: K) => void
}

// A dropdown. React Aria provides the popover (positioning, closing on Escape/outside click),
// keyboard navigation, type-to-select and screen reader support; we only style it.
export function Select<K extends string>({ label, options, value, onChange }: SelectProps<K>) {
  return (
    <AriaSelect
      className={styles.select}
      value={value}
      onChange={(key) => {
        const option = options.find((o) => o.id === key)
        if (option) onChange(option.id)
      }}
    >
      <Label className={styles.label}>{label}</Label>
      <Button className={styles.trigger}>
        <SelectValue className={styles.value} />
        <svg aria-hidden="true" className={styles.chevron} viewBox="0 0 16 16" width="14" height="14">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Button>
      <Popover className={styles.popover} offset={6}>
        <ListBox className={styles.list} items={options}>
          {(option) => (
            <ListBoxItem id={option.id} className={styles.item}>
              {option.name}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  )
}
