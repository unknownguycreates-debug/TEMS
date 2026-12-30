import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toggleTheme, useDark } from '@/lib/theme'

export function ThemeToggle({ className }: { className?: string }) {
  const label = useDark() ? 'Switch to light mode' : 'Switch to dark mode'
  return <Button variant="ghost" size="icon" className={className} aria-label={label} title={label} onClick={toggleTheme}><Sun className="hidden dark:block" /><Moon className="dark:hidden" /></Button>
}
