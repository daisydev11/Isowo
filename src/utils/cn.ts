import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge has to be told about our named font sizes, otherwise it reads
 * `text-eyebrow` as a colour and drops it when a real colour class follows.
 */
const twMerge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: ['display', 'display-sm', 'lead', 'eyebrow', 'card-title', 'page-title'] }] } },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
