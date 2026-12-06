// The museum at the end of the site (after the exit portal): three views in one full-screen space.
//   Gallery  — a sphere of your photographs you can spin and open
//   Projects — a grid of your freelance work (images or short videos)
//   About    — the chrome bot over your headline, with a sideways text track about you
// Everything shown is data from this file: swap the items, keep the shape.

export interface MuseumItem {
  url: string // path inside public/ (e.g. "museum/photos/01.jpg") or a full https:// link
  thumb?: string // smaller copy for the sphere / grid (falls back to url)
  poster?: string // still frame for a video
  kind: 'image' | 'video'
  title: string
  category: string // photos: the place / subject · work: the type of job
  year: string
  description: string
}

export const MUSEUM_ID = {
  mark: 'VK.H', // wordmark in the dock and the gallery intro
  name: 'Vamshi Krishna',
  role: 'Multidisciplinary Designer',
  available: 'Open to freelance projects.',
}

// Your photographs (public/museum/photos/NN.jpg, sphere thumbnails in photos/sm/).
const photo = (n: number, title: string, category: string): MuseumItem => {
  const f = String(n).padStart(2, '0') + '.jpg'
  return { url: 'museum/photos/' + f, thumb: 'museum/photos/sm/' + f, kind: 'image', title, category, year: '', description: '' }
}

export const PHOTOS: MuseumItem[] = [
  photo(1, 'Lakeside at night', 'Night'),
  photo(2, 'Central Phuket', 'Street · Thailand'),
  photo(3, 'Through the leaves', 'Hills'),
  photo(4, 'Roofs in the fog', 'Hills'),
  photo(5, 'Above the clouds', 'Hills'),
  photo(6, 'Ridge at dusk', 'Hills'),
  photo(7, 'Blue ridges', 'Hills'),
  photo(8, 'Hillside', 'Hills'),
  photo(9, 'Kitchen with a view', 'People'),
  photo(10, 'Snow peaks', 'Hills'),
  photo(11, 'Hill town road', 'Street'),
  photo(12, 'Boat on the lake', 'Landscape'),
  photo(13, 'Forest in fog', 'Hills'),
  photo(14, 'Looking up', 'Architecture'),
  photo(15, 'Village at dusk', 'Hills'),
  photo(16, 'Stone deity', 'Heritage'),
  photo(17, 'Temple walls', 'Heritage'),
  photo(18, 'The flute player', 'People'),
  photo(19, 'Market street', 'Street'),
  photo(20, 'Under the glass dome', 'Architecture'),
  photo(21, 'Carved dome', 'Heritage'),
  photo(22, 'Glasshouse', 'Architecture'),
  photo(23, 'Street lamps', 'Night'),
  photo(24, 'White curves', 'Architecture'),
  photo(25, 'Sky lantern', 'Night'),
  photo(26, 'Moon through the trees', 'Night'),
  photo(27, 'Lit leaves', 'Night'),
  photo(28, 'Lamp in the canopy', 'Night'),
  photo(29, 'Dome and wires', 'Heritage'),
  photo(30, 'Domes', 'Heritage'),
  photo(31, 'Clock tower', 'Street'),
  photo(32, 'The tower', 'Heritage'),
  photo(33, 'Two boys', 'People'),
  photo(34, 'Ruins', 'Heritage'),
  photo(35, 'Palace window', 'Heritage'),
  photo(36, 'The vendor', 'People · Market'),
  photo(37, 'Sunset over the water', 'Landscape'),
  photo(38, 'Temple against the sky', 'Heritage'),
  photo(39, 'Touching stone', 'Heritage'),
  photo(40, 'Brick and leaves', 'Architecture'),
  photo(41, 'Courtyard sky', 'Architecture'),
  photo(42, 'Reading at altitude', 'Travel'),
  photo(43, 'Window seat', 'Travel'),
  photo(44, 'Charminar, evening', 'Heritage · Hyderabad'),
  photo(45, 'Charminar', 'Heritage · Hyderabad'),
  photo(46, 'Feet over the valley', 'People'),
  photo(47, 'Canopy', 'Nature'),
  photo(48, 'Blossom', 'Nature'),
  photo(49, 'Gopuram at blue hour', 'Heritage'),
  photo(50, 'Moon over the sea', 'Night'),
  photo(51, 'The spire', 'Night'),
  photo(52, 'Concrete block', 'Architecture'),
  photo(53, 'Sun Temple, Konark', 'Heritage · Konark'),
  photo(54, 'Red box', 'Architecture'),
  photo(55, 'Petronas Towers', 'Street · Kuala Lumpur'),
  photo(56, 'Stepwell', 'Heritage'),
]

// Freelance work (public/museum/work/NN.jpg, grid thumbnails in work/sm/). Short videos: kind 'video' + an .mp4 url.
const work = (n: number, title: string, category: string, description: string): MuseumItem => {
  const f = String(n).padStart(2, '0') + '.jpg'
  return { url: 'museum/work/' + f, thumb: 'museum/work/sm/' + f, kind: 'image', title, category, year: '2025', description }
}

// films: a 12 s web clip (vN.mp4) with its first frame as the poster (vN.jpg)
const film = (n: number, title: string, category: string, description: string): MuseumItem => ({
  url: 'museum/work/v' + n + '.mp4',
  poster: 'museum/work/v' + n + '.jpg',
  kind: 'video',
  title,
  category,
  year: '2025',
  description,
})

export const WORK: MuseumItem[] = [
  film(7, 'Mugenjo · Film', 'Animation', 'A walk through the Japanese micro-living housing, rendered in D5.'),
  film(1, 'Auditorium campus · Film', 'Animation', 'Rain over the main auditorium and its landscaped grounds.'),
  film(3, 'Waterfront city · Film', 'Animation', 'An evening flight over a waterfront district and its pod-shaped pavilion.'),
  film(6, 'Izakaya bar · Clip', 'Animation', 'Moving through the neon-lit Japanese bar.'),
  film(4, 'Rooftop café · Day to night', 'Animation', 'The rooftop café as the light changes.'),
  film(2, 'Hostel · Walkthrough', 'Animation', 'Rooms, dorms and the café deck of the hostel.'),
  film(5, 'Residential cluster · Film', 'Animation', 'Aerial approach to a cluster of houses.'),
  work(1, 'Private residence · Exterior', 'Interiors & visualisation', 'A two-storey family home, rendered at golden hour for the client\'s approvals.'),
  work(2, 'Private residence · Staircase hall', 'Interiors & visualisation', 'The double-height hall: spiral stair, crystal chandelier, marble throughout.'),
  work(3, 'Private residence · Formal living', 'Interiors & visualisation', 'Formal living room under a coffered ceiling.'),
  work(4, 'Private residence · Master bath', 'Interiors & visualisation', 'Freestanding tub between marble walls and dark timber vanities.'),
  work(5, 'Private residence · Pool bar', 'Interiors & visualisation', 'Stone pool bar with swim-up stools, lit for the evening.'),
  work(6, 'Private residence · Pool patio', 'Interiors & visualisation', 'The rear terrace and pool at sunset. 25 room-by-room views in all.'),
  work(7, 'Izakaya bar · Hall', 'Hospitality interiors', 'A neon-lit Japanese bar: lantern clusters, mural wall, long communal tables.'),
  work(8, 'Izakaya bar · Lanterns', 'Hospitality interiors', 'Paper lanterns and signage set the mood over the dining floor.'),
  work(9, 'Izakaya bar · Bar counter', 'Hospitality interiors', 'Looking down the hall toward the bar.'),
  work(10, 'Rooftop café · Day', 'Hospitality interiors', 'A rooftop café with hanging timber batons, patterned tiles and a planted edge.'),
  work(11, 'Rooftop café · Lounge', 'Hospitality interiors', 'The lounge side, open to the sky.'),
  work(12, 'Rooftop café · Night', 'Hospitality interiors', 'The same bar after dark.'),
  work(13, 'Hostel campus · Courtyard', 'Architecture & visualisation', 'A pink hostel campus around a fountain court and a glass hall.'),
  work(14, 'Hostel campus · Approach', 'Architecture & visualisation', 'Porthole windows and the glazed common block from the lawn.'),
  work(15, 'Hostel rooms · Suite', 'Interiors & visualisation', 'Private room with a lit green wall behind the bed.'),
  work(16, 'Hostel rooms · Double', 'Interiors & visualisation', 'A bright double with a pallet bed and open shelving.'),
  work(17, 'Hostel rooms · Dorm', 'Interiors & visualisation', 'Six-bed dorm with planted wall panels and herringbone floor.'),
  work(18, 'Forest café · Autumn', 'Architecture & visualisation', 'A long low café in the woods, rendered across seasons.'),
  work(19, 'Forest café · Cloudy', 'Architecture & visualisation', 'The same building under overcast light.'),
  work(20, 'Forest café · Terrace', 'Architecture & visualisation', 'The curving timber canopy over the bar terrace.'),
  work(21, 'Mixed-use block · Day', 'Architecture & visualisation', 'A six-storey residential-commercial block with timber screens.'),
  work(22, 'Mixed-use block · Night', 'Architecture & visualisation', 'The block lit up at night.'),
  work(23, 'Parametric screen', 'Computational design', 'A Grasshopper-driven sun-shading screen and the shadow it casts.'),
]

// ---- About: headline + the sideways text track (stops alternate above / below the centre) ----

export const ABOUT_HEADLINE = ['Exploring where culture, emotion', 'and aesthetics meet, to shape', 'Design™ that tells a story.']
// the last line of the website: the end of the About track, in red
export const ABOUT_FINALE = ['Jack of all trades,', 'master of none.']

export const ABOUT_SUB = { lead: 'Currently at ', link: 'BIT Mesra · B.Arch' }

export type AboutStop =
  | { kind: 'paragraph'; heading: string; text: string }
  | { kind: 'list'; heading: string; items: string[] }
  | { kind: 'chapter'; heading: string; numeral: string; text: string }
  | { kind: 'quote'; text: string; by: string }
  | { kind: 'stats'; heading: string; items: string[] }
  | { kind: 'links'; heading: string; items: { text: string; href?: string }[] }

export const ABOUT_STOPS: AboutStop[] = [
  {
    kind: 'paragraph',
    heading: 'Architecture',
    text: 'Studio work from clubhouses to group housing: buildings that grow out of their place and its people.',
  },
  { kind: 'list', heading: 'Practice', items: ['Architectural Design', 'Computational Design', 'Visualisation', 'Photography'] },
  {
    kind: 'chapter',
    heading: 'Part One  ·  Craft',
    numeral: 'I',
    text: 'Design is more than aesthetics. It is a tool to tell stories and navigate identities.',
  },
  {
    kind: 'stats',
    heading: 'Recognition',
    items: ['2025  NASA HUDCO Trophy', '2026  Solar Decathlon India', '07  Workshops', '2023  At BIT Mesra'],
  },
  {
    kind: 'paragraph',
    heading: 'Freelance',
    text: 'Renders, interiors and visualisation for clients since 2025, from bars and bedrooms to hillside resorts.',
  },
  {
    kind: 'chapter',
    heading: 'Part Two  ·  Seeing',
    numeral: 'II',
    text: 'Photography taught me to frame a building long before I draw it.',
  },
  { kind: 'list', heading: 'Tools', items: ['Rhino + Grasshopper', 'Revit', 'AutoCAD', 'Twinmotion', 'Photoshop · Illustrator'] },
  {
    kind: 'quote',
    text: '“Find the balance between enduring values and constant change.”',
    by: '— Design note',
  },
  {
    kind: 'links',
    heading: 'Contact',
    items: [
      { text: '8ightarchitects@gmail.com →', href: 'mailto:8ightarchitects@gmail.com' },
      { text: 'Instagram @abhi.perspective →', href: 'https://instagram.com/abhi.perspective' },
      { text: 'Fiverr @abhii1909 →', href: 'https://www.fiverr.com/abhii1909' },
    ],
  },
]
