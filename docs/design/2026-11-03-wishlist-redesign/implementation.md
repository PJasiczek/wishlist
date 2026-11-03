# Variant A

Piotr selected variant A: framed charcoal product cards, a lime primary action,
large product photography and the rounded “w” with a sparkle. It most closely
follows the supplied visual references.

Reference: [static variants](wishlist-redesign.html).

Implementation covers the shared header, list, URL form, filters, product cards,
product details and price history. Existing offer actions, manual pricing,
currency conversion and URL filter state remain in place.

Brand assets live in public/. Rebuild the raster icons on Windows with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/generate-icons.ps1
```

SVG and ICO favicons use a lime background; Apple and app icons use a charcoal
background. The manifest declares ordinary icons, not maskable ones or offline support.

Validation: lint, build and 57 existing tests passed. Static renders of real
components with isolated sample data were inspected at desktop and 320 px widths,
including long names, missing images, missing prices and manual prices.
The fixture renderer makes no database requests. Full live interaction and
screen reader testing remain unverified; this work does not claim WCAG certification.
Production and daily-driver preview channels were not used.
