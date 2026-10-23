import { useId, useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

// The single entry point for adding products: accepts an EAN, a name or a shop link.
// Submitting is a placeholder until adding by link lands (build step 3 in the plan).
export function AddProductForm() {
  const id = useId()
  const [status, setStatus] = useState('')

  return (
    <form
      className="w-full max-w-2xl"
      onSubmit={(event) => {
        event.preventDefault()
        setStatus("Adding products isn't available yet.")
      }}
    >
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        Add a product
      </label>
      <div className="relative flex h-14 items-center gap-2 rounded-full border border-input bg-card py-1.5 pr-1.5 pl-12 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
        <Search className="absolute left-4 size-5 text-muted-foreground" aria-hidden="true" />
        <Input
          id={id}
          name="query"
          autoComplete="off"
          placeholder="EAN, name or shop link"
          aria-describedby={`${id}-hint`}
          className="h-11 border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 focus-visible:outline-none dark:bg-transparent"
        />
        <Button type="submit">Add</Button>
      </div>
      <p id={`${id}-hint`} className="mt-2 ml-1 text-sm text-muted-foreground">
        We find the photo, the description and the lowest price in shops in Poland and Germany.
      </p>
      <p role="status" className="mt-2 ml-1 text-sm">
        {status}
      </p>
    </form>
  )
}
