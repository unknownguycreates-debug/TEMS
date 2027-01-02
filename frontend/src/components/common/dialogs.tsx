import { zodResolver } from '@hookform/resolvers/zod'
import { useSyncExternalStore } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { FileUpload } from '@/components/common/file-upload'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { messageOf } from '@/lib/api'
import { profileLink, type ProfileSite } from '@/lib/profile-links'
import { cn } from '@/lib/utils'
import type { FileRef } from '@/types'

type Option = string | { value: string; label: string }
export interface Field {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'date' | 'time' | 'email' | 'url' | 'select' | 'checks' | 'switch' | 'files' | 'profile' | 'password'
  options?: readonly Option[]
  optional?: boolean
  /** Take half the row on wider screens. */
  half?: boolean
  hint?: string
  /** For files: accept only a PDF, JPG or PNG. */
  proof?: boolean
  /** For a profile field: the site the profile is on. */
  site?: ProfileSite
  max?: number
}
// Values come from a field list chosen at run time, so callers narrow them at the point of use.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type FormValues = Record<string, any>

export interface FormConfig {
  title: string
  description?: string
  fields: Field[]
  values?: FormValues
  submitLabel: string
  /** Sends the form to the backend first. It stays open until the backend accepts it. */
  send?: (values: FormValues) => Promise<unknown>
  onSubmit: (values: FormValues) => void
}
export interface ConfirmConfig {
  title: string
  body: string
  confirmLabel: string
  destructive?: boolean
  onConfirm: () => void
}

type State = { key: number; form: FormConfig | null; confirm: ConfirmConfig | null }
let state: State = { key: 0, form: null, confirm: null }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

/** Open the shared form dialog from anywhere. */
export const openForm = (form: FormConfig) => set({ form, key: state.key + 1 })
/** Ask before an action that removes or replaces a record. */
export const confirmAction = (confirm: ConfirmConfig) => set({ confirm })

const DEFAULTS = { checks: [], files: [], switch: false } as Record<string, unknown>

function ruleFor(f: Field): z.ZodType {
  const missing = `${f.label} is required`
  switch (f.type) {
    case 'number': {
      const max = f.max ?? 1e9
      return z.preprocess(
        (v) => (v === '' || v === null ? (f.optional ? 0 : undefined) : Number(v)),
        z.number({ error: missing }).min(0, 'Enter zero or more').max(max, `Enter ${max} or less`),
      )
    }
    case 'email':
      return f.optional ? z.union([z.literal(''), z.email('Enter a valid email address')]) : z.email('Enter a valid email address')
    case 'url': {
      const url = z.url({ protocol: /^https?$/, error: 'Enter a full link that starts with https://' })
      return f.optional ? z.union([z.literal(''), url]) : url
    }
    case 'profile':
      return z.string().trim().refine((v) => !v || profileLink(f.site!, v), `Enter a ${f.site} profile link or username`).transform((v) => v && profileLink(f.site!, v))
    case 'checks':
      return f.optional ? z.array(z.string()) : z.array(z.string()).min(1, `Choose at least one ${f.label.toLowerCase()}`)
    case 'files':
      return f.optional ? z.array(z.any()) : z.array(z.any()).min(1, 'Attach at least one file')
    case 'password':
      return z.string().min(1, missing) // Spaces count in a password.
    case 'switch':
      return z.boolean()
    default:
      return f.optional ? z.string().trim() : z.string().trim().min(1, missing)
  }
}

export function DialogHost() {
  const s = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state)
  return (
    <>
      <Dialog open={!!s.form} onOpenChange={(open) => !open && set({ form: null })}>
        {s.form && <FormBody key={s.key} config={s.form} />}
      </Dialog>
      <AlertDialog open={!!s.confirm} onOpenChange={(open) => !open && set({ confirm: null })}>
        {s.confirm && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{s.confirm.title}</AlertDialogTitle>
              <AlertDialogDescription>{s.confirm.body}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction className={cn(s.confirm.destructive && buttonVariants({ variant: 'destructive' }))} onClick={s.confirm.onConfirm}>{s.confirm.confirmLabel}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </>
  )
}

function FormBody({ config }: { config: FormConfig }) {
  const schema = z.object(Object.fromEntries(config.fields.map((f) => [f.name, ruleFor(f)])))
  const defaults = Object.fromEntries(config.fields.map((f) => [f.name, config.values?.[f.name] ?? DEFAULTS[f.type ?? 'text'] ?? '']))
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema) as never, defaultValues: defaults })
  const submit = handleSubmit(async (values) => {
    try {
      await config.send?.(values)
    } catch (e) {
      toast.error(messageOf(e))
      return
    }
    set({ form: null })
    config.onSubmit(values)
  })

  return (
    <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-xl" {...(config.description ? {} : { 'aria-describedby': undefined })}>
      <DialogHeader className="border-b px-6 py-4 text-left">
        <DialogTitle>{config.title}</DialogTitle>
        {config.description && <DialogDescription>{config.description}</DialogDescription>}
      </DialogHeader>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="grid flex-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          {config.fields.map((f) => {
            const id = `f-${f.name}`
            const error = errors[f.name]?.message as string | undefined
            const described = error ? `${id}-error` : f.hint ? `${id}-hint` : undefined
            return (
              <div key={f.name} className={cn('grid content-start gap-1.5', !f.half && 'sm:col-span-2')}>
                {f.type !== 'switch' && (
                  <Label htmlFor={id} id={`${id}-label`}>{f.label}{f.optional && <span className="text-muted-foreground font-normal">(optional)</span>}</Label>
                )}
                <Controller
                  control={control}
                  name={f.name}
                  render={({ field }) => {
                    const a11y = { id, 'aria-invalid': !!error, 'aria-describedby': described }
                    if (f.type === 'textarea') return <Textarea {...field} {...a11y} rows={3} />
                    if (f.type === 'select')
                      return (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger {...a11y} className="w-full"><SelectValue placeholder="Choose" /></SelectTrigger>
                          <SelectContent>
                            {f.options?.map((o) => {
                              const opt = typeof o === 'string' ? { value: o, label: o } : o
                              return <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                            })}
                          </SelectContent>
                        </Select>
                      )
                    if (f.type === 'checks')
                      return (
                        <div role="group" aria-labelledby={`${id}-label`} className="border-input grid max-h-44 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
                          {f.options?.map((o) => {
                            const opt = typeof o === 'string' ? { value: o, label: o } : o
                            const list = field.value as string[]
                            return (
                              <label key={opt.value} className="flex items-center gap-2">
                                <Checkbox checked={list.includes(opt.value)} onCheckedChange={(c) => field.onChange(c ? [...list, opt.value] : list.filter((v) => v !== opt.value))} />
                                {opt.label}
                              </label>
                            )
                          })}
                        </div>
                      )
                    if (f.type === 'switch')
                      return <label className="flex items-center gap-3"><Switch {...a11y} checked={field.value} onCheckedChange={field.onChange} /><span className="font-medium">{f.label}</span></label>
                    if (f.type === 'files') return <FileUpload id={id} proof={f.proof} files={field.value as FileRef[]} onChange={field.onChange} />
                    return <Input {...field} {...a11y} type={f.type === 'profile' ? 'text' : (f.type ?? 'text')} inputMode={f.type === 'number' ? 'numeric' : undefined} />
                  }}
                />
                {error ? <p id={`${id}-error`} role="alert" className="text-destructive text-[13px]">{error}</p> : f.hint && <p id={`${id}-hint`} className="text-muted-foreground text-[13px]">{f.hint}</p>}
              </div>
            )
          })}
        </div>
        <DialogFooter className="border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={() => set({ form: null })}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{config.submitLabel}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
