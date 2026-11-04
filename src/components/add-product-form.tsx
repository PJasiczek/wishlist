import { useId, useState } from 'react'
import { useAction, useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { Search, Sparkles } from 'lucide-react'
import { api } from '../../convex/_generated/api'
import type { PageReading } from '../../convex/lib/pageReader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ManualPriceForm } from '@/components/manual-price-form'
import { toPageUrl } from '@/lib/links'
import type { Id } from '../../convex/_generated/dataModel'

type NeedsPrice = { url: string; reading: Exclude<PageReading, { kind: 'full' }> }

// The single entry point for adding products. Today it takes a shop link: pages we can
// read are added at once; pages that block us or show no price open ManualPriceForm.
// Search by EAN or name comes later (build step 6 in the plan).
export function AddProductForm({ defaultCategoryId }: { defaultCategoryId?: Id<'categories'> }) {
  const id = useId()
  const readPage = useAction(api.pages.read)
  const addProduct = useMutation(api.products.add)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [needsPrice, setNeedsPrice] = useState<NeedsPrice>()

  async function submit() {
    if (busy) return
    const url = toPageUrl(query)
    if (!url) {
      setStatus('Paste a link to a product page. Search by EAN or name is coming later.')
      return
    }
    setBusy(true)
    setNeedsPrice(undefined)
    setStatus('Reading the shop page…')
    try {
      const { url: pageUrl, reading } = await readPage({ url })
      if (reading.kind !== 'full') {
        setNeedsPrice({ url: pageUrl, reading })
        setStatus('')
        return
      }
      const result = await addProduct({
        categoryId: defaultCategoryId,
        url: pageUrl,
        product: reading.product,
        price: reading.price,
        priceSource: 'page',
        inStock: reading.inStock,
      })
      setStatus(result.status === 'added' ? `Added ${reading.product.name}.` : 'This page is already on your list.')
      if (result.status === 'added') setQuery('')
    } catch (error) {
      setStatus(error instanceof ConvexError ? String(error.data) : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="w-full min-w-0 max-w-2xl">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <label htmlFor={id} className="mb-2 block text-sm font-medium">
          Add a product
        </label>
        <div className="wishlist-link-field relative flex h-16 items-center gap-2 rounded-full border border-input bg-card py-1.5 pr-1.5 pl-12 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
          <Search className="absolute left-4 size-5 text-muted-foreground" aria-hidden="true" />
          <Input
            id={id}
            name="query"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Paste a shop link"
            aria-describedby={`${id}-hint ${id}-status`}
            className="h-11 min-w-0 border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 focus-visible:outline-none dark:bg-transparent"
          />
          <Button type="submit" disabled={busy}>
            {busy ? 'Adding…' : 'Add'}
          </Button>
        </div>
        <p id={`${id}-hint`} className="mt-3 ml-1 flex items-start gap-2 text-sm text-muted-foreground">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>We read the photo, the description and the price from the shop page.</span>
        </p>
      </form>

      <p id={`${id}-status`} role="status" className="mt-2 ml-1 text-sm empty:hidden">
        {status}
      </p>

      {needsPrice && (
        <ManualPriceForm
          categoryId={defaultCategoryId}
          key={needsPrice.url}
          url={needsPrice.url}
          reading={needsPrice.reading}
          onCancel={() => setNeedsPrice(undefined)}
          onAdded={(message) => {
            setNeedsPrice(undefined)
            setQuery('')
            setStatus(message)
          }}
        />
      )}
    </div>
  )
}
