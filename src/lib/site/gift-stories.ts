/**
 * "Gift Stories": the short vertical videos on the home pages.
 *
 * GENERATED CONTENT — not business data. Each video in public/site/stories was rendered (ffmpeg: full-frame pans and push-ins,
 * cut with transitions) from the catalogue's own product photos, listed below by SKU, so everything on screen is a real
 * product that can be opened and bought or quoted. Titles and blurbs are editorial copy written for the site; they
 * describe only what is visible in the photos or stated in the product records, and make no claims about
 * customers, sales or quality. Regenerate the clips if these SKUs change (see docs/storefront-redesign.md).
 */
export type GiftStory = {
  key: string
  title: string
  blurb: string
  /** Product line the story belongs to (lib/catalogue/product-lines.ts), for the "see all" link. */
  lineKey: string
  /** SKUs that appear in the video, in order. Resolved against the live catalogue at render time. */
  skus: string[]
  video: string
  poster: string
  source: 'generated'
}

const story = (s: Omit<GiftStory, 'video' | 'poster' | 'source'>): GiftStory => ({
  ...s,
  video: `/site/stories/${s.key}.mp4`,
  poster: `/site/stories/${s.key}.webp`,
  source: 'generated',
})

export const GIFT_STORIES: GiftStory[] = [
  story({ key: 'combo-6-7', title: 'The full desk-to-travel set', blurb: 'Six and seven piece sets, boxed together: bottles, diaries, pens and the small extras that make a set feel complete.', lineKey: 'sets-6-7', skus: ['HGS-K605', 'HGS-K613', 'HGS-K620', 'HGS-K711', 'HGS-K703', 'HGS-K719'] }),
  story({ key: 'combo-3', title: 'Three pieces, one box', blurb: 'Compact three-in-one sets that work for large teams and still open like a proper gift.', lineKey: 'sets-3', skus: ['HGS-K307', 'HGS-K319', 'HGS-K329', 'HGS-K363', 'HGS-K351', 'HGS-K374'] }),
  story({ key: 'notebooks', title: 'Diaries people keep on the desk', blurb: 'A5 notebook diaries in leather-look and marble finishes, made for everyday notes.', lineKey: 'diaries', skus: ['NO-05', 'NO-12', 'NO-18', 'NO-54', 'NO-43', 'NO-69'] }),
  story({ key: 'drinkware', title: 'Bottles for every bag', blurb: 'Steel and glass bottles that go from the office to the gym and back.', lineKey: 'bottles', skus: ['HGS-B105', 'HGS-B111', 'HGS-B117', 'HGS-B136', 'HGS-B129', 'HGS-B142'] }),
  story({ key: 'mugs', title: 'The everyday mug', blurb: 'The mug that gets used every single morning.', lineKey: 'mugs', skus: ['HGS-M104', 'HGS-M111', 'HGS-M117', 'HGS-M134', 'HGS-M128', 'HGS-M139'] }),
  story({ key: 'gadgets', title: 'Small tech, big use', blurb: 'Useful gadgets for the desk and the commute, picked from the tech range.', lineKey: 'gadgets', skus: ['HGS-G103', 'HGS-G109', 'HGS-G113', 'HGS-G127', 'HGS-G123', 'HGS-G133'] }),
  story({ key: 'eco', title: 'Eco notebooks', blurb: 'Notebooks in natural and recycled materials, for programmes that want a lighter footprint.', lineKey: 'eco-notebooks', skus: ['HGS-D102', 'HGS-D104', 'HGS-D106', 'HGS-D113', 'HGS-D110', 'HGS-D115'] }),
  story({ key: 'keychains', title: 'Keychains by the hundred', blurb: 'Metal and leather-look keychains that suit event giveaways and welcome kits at scale.', lineKey: 'keychains', skus: ['HGS-K106', 'HGS-K114', 'HGS-K123', 'HGS-K148', 'HGS-K140', 'HGS-K157'] }),
]
