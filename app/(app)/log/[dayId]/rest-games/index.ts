import type { ComponentType } from 'react'
import type { GameProps } from './types'
import Stack from './games/stack'
import PlateMath from './games/plate-math'
import MuscleMatch from './games/muscle-match'
import Game2048 from './games/game-2048'

export type GameDef = {
  id: string
  name: string
  blurb: string
  Component: ComponentType<GameProps>
}

export const GAMES: GameDef[] = [
  { id: 'stack', name: 'Stack', blurb: 'Tap to drop. Overhang gets sliced off.', Component: Stack },
  { id: 'plate-math', name: 'Plate Math', blurb: 'Add up the bar, then load it. Gets faster.', Component: PlateMath },
  { id: 'muscle-match', name: 'Muscle Match', blurb: 'Pick the main muscle for the exercise.', Component: MuscleMatch },
  { id: '2048', name: '2048', blurb: 'Swipe to merge. The board carries over.', Component: Game2048 },
]

