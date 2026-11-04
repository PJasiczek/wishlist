import { useState } from 'react'

export function ProductImage({ src, className, loading }: { src?: string; className?: string; loading?: 'lazy' }) {
  return <ImageState key={src ?? 'empty'} src={src} className={className} loading={loading} />
}

function ImageState({ src, className, loading }: { src?: string; className?: string; loading?: 'lazy' }) {
  const [failed, setFailed] = useState(false)
  return src && !failed
    ? <img src={src} alt="" referrerPolicy="no-referrer" loading={loading} className={className} onError={() => setFailed(true)} />
    : <p className="p-5 text-center text-sm text-muted-foreground">{src ? 'Photo could not be loaded' : 'No photo available'}</p>
}
