/** Smooth-scrolls to a section. Works the same under the browser and memory routers. */
export function scrollToSection(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
