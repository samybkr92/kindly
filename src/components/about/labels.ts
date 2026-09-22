/**
 * Display text for the About-section enums. Stored values stay short and
 * stable; these are what people read.
 */
export const ABOUT_LABELS: Record<string, string> = {
  // hobby levels
  curious: 'Curious',
  learning: 'Learning',
  regular: 'Regular',
  obsessed: 'Obsessed',
  // language levels
  basic: 'Basic',
  conversational: 'Conversational',
  fluent: 'Fluent',
  native: 'Native',
  // currently
  reading: 'Reading',
  listening: 'Listening to',
  watching: 'Watching',
  making: 'Making',
  playing: 'Playing',
  // favorites
  book: 'Books',
  film: 'Films',
  album: 'Albums',
  artist: 'Artists',
  food: 'Food',
  place: 'Places',
  game: 'Games',
  // places
  home: 'Home',
  lived: 'Lived in',
  visited: 'Visited',
  dream: 'Someday',
};

export const label = (value: string) => ABOUT_LABELS[value] ?? value;
