import type { Unit } from './api/metrics'

// How numbers are shown, by their unit (the API says which: /api/metrics/available)
export function formatValue(value: number, unit: Unit | undefined): string {
  switch (unit) {
    case 'percent':
      return formatPercent(value)
    case 'bytes':
      return formatBytes(value)
    case 'bytesPerSecond':
      return `${formatBytes(value)}/s`
    case 'celsius':
      return `${value.toFixed(0)} °C`
    case 'rpm':
      return `${value.toFixed(0)} RPM`
    case 'watts':
      return `${value.toFixed(value < 10 ? 1 : 0)} W`
    default:
      return compact.format(value) // 'number', or the unit isn't known yet: 1.2, 345, 16.5G
  }
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

export function formatPercent(value: number): string {
  return `${value.toFixed(value < 10 ? 1 : 0)} %`
}

// Powers of 1024, named like docker stats does (KiB, MiB, GiB)
const byteUnits = ['B', 'KiB', 'MiB', 'GiB', 'TiB']

export function formatBytes(bytes: number): string {
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < byteUnits.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(value < 10 && unit > 0 ? 1 : 0)} ${byteUnits[unit]}`
}
