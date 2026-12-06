import { useId, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { MAX_PRODUCT_NAME } from '../../convex/lib/productName'
import { Button } from '@/components/ui/button'
import { FormDialog, errorMessage } from '@/components/form-dialog'
import { Input } from '@/components/ui/input'

// "Rename" button with a dialog for changing a product's name after it was added.
// Focus returns to the button on close; the result is announced in a status region.
export function RenameProductButton({ productId, name }: { productId: Id<'products'>; name: string }) {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')
  return <div className="min-w-0">
    <FormDialog title={`Rename ${name}`} open={open} onOpenChange={setOpen} trigger={<Button type="button" variant="outline" aria-label={`Rename ${name}`}>Rename</Button>}>
      {open && <RenameForm productId={productId} name={name} onSaved={() => {
        setStatus('Product renamed.')
        setOpen(false)
      }} />}
    </FormDialog>
    <p role="status" className="mt-1 text-sm">{!open && status}</p>
  </div>
}

function RenameForm({ productId, name: initialName, onSaved }: { productId: Id<'products'>; name: string; onSaved: () => void }) {
  const id = useId()
  const rename = useMutation(api.products.rename)
  const [name, setName] = useState(initialName)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <form className="grid gap-3" onSubmit={async (event) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await rename({ productId, name })
      onSaved()
    } catch (error) { setError(errorMessage(error)) } finally { setBusy(false) }
  }}>
    <label htmlFor={id}>Product name</label>
    <Input id={id} className="h-11" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={!!error} aria-describedby={`${id}-hint ${id}-error`} />
    <p id={`${id}-hint`} className="text-sm text-muted-foreground">1 to {MAX_PRODUCT_NAME} characters. Prices and shops stay as they are.</p>
    <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>
    <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save name'}</Button>
  </form>
}
