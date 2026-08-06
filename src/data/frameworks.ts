export interface FrameworkSignature {
  name: string
  /** Substring to look for in the lowercased `x-powered-by` header. */
  header?: string
  /** Substrings to look for in the lowercased HTML body. */
  markers?: string[]
}

/** Ordered most-specific first — the first match wins. */
export const FRAMEWORK_SIGNATURES: FrameworkSignature[] = [
  { name: 'Next.js', header: 'next.js', markers: ['/_next/static', '__next_f', 'id="__next"'] },
  { name: 'Nuxt', markers: ['__nuxt__', '/_nuxt/'] },
  { name: 'SvelteKit', markers: ['__sveltekit', '/_app/immutable/'] },
  { name: 'Astro', markers: ['astro-island', 'astro:', '/_astro/'] },
  { name: 'Remix', markers: ['__remixcontext', '__remixmanifest'] },
  { name: 'Angular', markers: ['ng-version', '<app-root'] },
  { name: 'Vite', markers: ['/@vite/client', '/@react-refresh'] },
  { name: 'Docusaurus', markers: ['__docusaurus'] },
  { name: 'Storybook', markers: ['storybook-root', 'sb-preparing-story'] },
  { name: 'React', markers: ['data-reactroot', 'id="root"'] },
  { name: 'Express', header: 'express' },
]
