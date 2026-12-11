export type GameProps = {
  // False when the rest is over (or the overlay is paused): the game freezes.
  running: boolean
  onScore: (n: number) => void
}
