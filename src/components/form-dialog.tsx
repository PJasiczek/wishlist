import { Dialog } from 'radix-ui'
import { ConvexError } from 'convex/values'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

// Turns a failed mutation into text for a form's alert region.
export function errorMessage(error: unknown) {
  return error instanceof ConvexError ? String(error.data) : 'Saving failed. Try again.'
}

// Modal shell for small edit forms. Radix handles focus trapping, Escape and focus
// return; pass restoreFocus when the trigger may be gone after saving.
export function FormDialog({ title, trigger, children, open, onOpenChange, restoreFocus }: {
  title: string; trigger?: ReactNode; children: ReactNode; open: boolean; onOpenChange: (open: boolean) => void; restoreFocus?: () => void
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-black/75" />
      <Dialog.Content aria-describedby={undefined} onCloseAutoFocus={(event) => {
        if (restoreFocus) { event.preventDefault(); restoreFocus() }
      }} className="fixed inset-4 z-50 m-auto h-fit max-h-[calc(100%-2rem)] w-auto max-w-lg overflow-y-auto rounded-2xl border bg-background p-5 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <Dialog.Title className="text-xl font-semibold">{title}</Dialog.Title>
          <Dialog.Close asChild><Button variant="ghost" type="button">Close</Button></Dialog.Close>
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
