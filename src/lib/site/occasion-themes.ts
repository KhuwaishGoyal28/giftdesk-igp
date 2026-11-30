/**
 * Visual themes for occasion and collection pages. Opening an occasion re-colours the page (banner, accents,
 * background tint, pattern) so each moment feels its own. Pure presentation; products still come from the catalogue.
 */
import { media, type MediaEntry } from '@/lib/placeholder-media'

export type OccasionTheme = {
  /** Banner background */
  banner: string
  /** Light page tint behind the products */
  paper: string
  /** Accent used for eyebrows, chips and hovers (on light backgrounds) */
  accent: string
  /** Accent on the dark banner */
  glow: string
  /** Soft tint for image placeholders */
  sand: string
  pattern: 'confetti' | 'hearts' | 'leaves' | 'stars' | 'diamonds' | 'lights'
  eyebrow: string
  tagline: string
  art?: MediaEntry
}

const THEMES: Record<string, OccasionTheme> = {
  'birthday-gifts': { banner: 'linear-gradient(120deg,#2E0B26 0%,#6B1A47 55%,#B23A68 100%)', paper: '#FFF6F8', accent: '#B23A68', glow: '#FFC2D4', sand: '#FBE4EC', pattern: 'confetti', eyebrow: 'Birthday', tagline: 'Something they will actually want to unwrap.', art: media('occasions', 'birthday') },
  'anniversary-gifts': { banner: 'linear-gradient(120deg,#22090F 0%,#5C1A2A 55%,#8E3446 100%)', paper: '#FFF7F5', accent: '#8E3446', glow: '#F3CBBE', sand: '#F8E3DE', pattern: 'hearts', eyebrow: 'Anniversary', tagline: 'Keepsakes for the people who matter most.', art: media('occasions', 'anniversary') },
  'housewarming-gifts': { banner: 'linear-gradient(120deg,#22170F 0%,#5E3A22 55%,#9A6236 100%)', paper: '#FCF6EF', accent: '#9A6236', glow: '#EBCFA8', sand: '#F3E4D2', pattern: 'leaves', eyebrow: 'Housewarming', tagline: 'A warm welcome to a new home.', art: media('occasions', 'housewarming') },
  'thank-you-gifts': { banner: 'linear-gradient(120deg,#18142F 0%,#3B3170 55%,#6A5BB0 100%)', paper: '#F8F6FF', accent: '#5A4BA0', glow: '#D9CFFF', sand: '#ECE7FB', pattern: 'stars', eyebrow: 'Thank you', tagline: 'A thoughtful way to say thanks.', art: media('occasions', 'thank-you') },
  'self-care-gifts': { banner: 'linear-gradient(120deg,#0F201A 0%,#2A4A3B 55%,#4F7A63 100%)', paper: '#F5FAF6', accent: '#3F6650', glow: '#CDE8D6', sand: '#E3F0E7', pattern: 'leaves', eyebrow: 'Self-care & wellness', tagline: 'A little pause, thoughtfully packaged.', art: media('occasions', 'self-care-wellness') },
  'festival-gifting': { banner: 'linear-gradient(120deg,#250807 0%,#6A1A10 55%,#A23A16 100%)', paper: '#FFF8F0', accent: '#A2511A', glow: '#F6CF7A', sand: '#F8E8D2', pattern: 'lights', eyebrow: 'Festive', tagline: 'Seasonal gifting, sorted early.', art: media('heroes', 'personal-festive') },
  'client-appreciation': { banner: 'linear-gradient(120deg,#14131F 0%,#2D2633 55%,#5A4632 100%)', paper: '#FBF7F0', accent: '#9A7230', glow: '#F2DDA9', sand: '#F1E6D3', pattern: 'diamonds', eyebrow: 'Client appreciation', tagline: 'Gifts that strengthen business relationships.', art: media('occasions', 'client-appreciation') },
  'executive-edit': { banner: 'linear-gradient(120deg,#0E0D18 0%,#24233F 60%,#3B3A5E 100%)', paper: '#F7F6FA', accent: '#4B4A7A', glow: '#E9D29E', sand: '#E9E7F0', pattern: 'diamonds', eyebrow: 'The Executive Edit', tagline: 'Premium gifts for leadership and key clients.', art: media('heroes', 'corporate-client-appreciation') },
  'new-joiner-essentials': { banner: 'linear-gradient(120deg,#0F1A24 0%,#1F3A52 55%,#3A6A8C 100%)', paper: '#F4F9FC', accent: '#2F5D82', glow: '#BFE0F4', sand: '#E1EEF6', pattern: 'stars', eyebrow: 'Onboarding', tagline: 'First-day kits that set the tone.', art: media('occasions', 'employee-onboarding') },
  'welcome-kits': { banner: 'linear-gradient(120deg,#0F1A24 0%,#1F3A52 55%,#3A6A8C 100%)', paper: '#F4F9FC', accent: '#2F5D82', glow: '#BFE0F4', sand: '#E1EEF6', pattern: 'stars', eyebrow: 'Welcome kits', tagline: 'Branded kits for every new batch.', art: media('heroes', 'corporate-welcome-kit') },
  'conference-and-events': { banner: 'linear-gradient(120deg,#0E1517 0%,#1E3A3F 55%,#2F6068 100%)', paper: '#F3F9F9', accent: '#2F6068', glow: '#BFE6E6', sand: '#DFEFEF', pattern: 'diamonds', eyebrow: 'Events', tagline: 'Practical gifts for offsites and summits.', art: media('occasions', 'conferences-events') },
  'sustainable-gifting': { banner: 'linear-gradient(120deg,#101C12 0%,#2C4A2E 55%,#5A7A3E 100%)', paper: '#F6FAF2', accent: '#4F6E35', glow: '#D6EBC0', sand: '#E6F0DC', pattern: 'leaves', eyebrow: 'Sustainable', tagline: 'Thoughtful, eco-conscious gifting.', art: media('occasions', 'eco-gifts') },
}

const DEFAULT_THEME: OccasionTheme = { banner: 'linear-gradient(120deg,#0E0D18 0%,#24233F 60%,#3B3A5E 100%)', paper: '#FBF7F0', accent: '#B4873A', glow: '#F2DDA9', sand: '#F3EADB', pattern: 'diamonds', eyebrow: 'Collection', tagline: 'Curated from the live catalogue.' }

export function occasionTheme(slug: string): OccasionTheme {
  return THEMES[slug] || DEFAULT_THEME
}

/** Background pattern for the banner, as CSS. */
export function patternCss(pattern: OccasionTheme['pattern'], glow: string): string {
  const c = (o: number) => `${glow}${Math.round(o * 255).toString(16).padStart(2, '0')}`
  switch (pattern) {
    case 'confetti':
      return `radial-gradient(${c(0.55)} 2px,transparent 2.5px) 0 0/42px 42px,radial-gradient(${c(0.35)} 1.5px,transparent 2px) 21px 21px/42px 42px`
    case 'hearts':
    case 'stars':
      return `radial-gradient(${c(0.4)} 1.4px,transparent 1.8px) 0 0/34px 34px,radial-gradient(${c(0.22)} 1px,transparent 1.4px) 17px 17px/34px 34px`
    case 'leaves':
      return `radial-gradient(60% 40% at 10% 20%,${c(0.16)},transparent 70%),radial-gradient(50% 40% at 90% 80%,${c(0.14)},transparent 70%)`
    case 'lights':
      return `radial-gradient(${c(0.7)} 2.5px,transparent 3px) 0 0/60px 60px,radial-gradient(${c(0.25)} 9px,transparent 10px) 0 0/60px 60px`
    default:
      return `linear-gradient(45deg,${c(0.06)} 25%,transparent 25%,transparent 75%,${c(0.06)} 75%) 0 0/28px 28px,linear-gradient(45deg,${c(0.06)} 25%,transparent 25%,transparent 75%,${c(0.06)} 75%) 14px 14px/28px 28px`
  }
}
