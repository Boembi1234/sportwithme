import type { User } from './types'
import type { MatchInfo, World } from './world'

/** Ein kommendes Spiel, bei dem Freunde spielen oder zuschauen */
export interface FriendGame {
  info: MatchInfo
  playing: User[]
  watching: User[]
}

/** Die nächsten Spiele meiner Freunde, egal wie weit weg; `include` grenzt auf einen Kreis ein */
export function friendGames(world: World, at: Date, include: (user: User) => boolean = () => true): FriendGame[] {
  const friends = (users: User[]) => users.filter((u, i) => u.id !== world.me.id && include(u) && users.findIndex((v) => v.id === u.id) === i)
  return world.matches
    .filter((info) => info.start > at)
    .map((info) => {
      const playing = friends([...info.playing, ...info.friendsPlaying])
      return { info, playing, watching: friends(info.friendsGoing).filter((u) => !playing.some((p) => p.id === u.id)) }
    })
    .filter((game) => game.playing.length + game.watching.length > 0)
    .sort((a, b) => a.info.start.getTime() - b.info.start.getTime())
}

/** «Du», «Tim und Nina», «Tim, Nina und 2 weitere» */
function names(list: string[]): string {
  if (list.length <= 2) return list.join(' und ')
  if (list.length === 3) return `${list[0]}, ${list[1]} und ${list[2]}`
  return `${list[0]}, ${list[1]} und ${list.length - 2} weitere`
}

/** «Tim spielt», «Du und Tim spielen, Nina schaut zu» */
export function friendLine({ info, playing, watching }: FriendGame): string {
  const first = (u: User) => u.name.split(' ')[0]
  const me = info.mePlayer || info.iPlay
  const players = [...(me && playing.length ? ['Du'] : []), ...playing.map(first)]
  return [
    players.length ? `${names(players)} ${players.length === 1 ? 'spielt' : 'spielen'}` : '',
    watching.length ? `${names(watching.map(first))} ${watching.length === 1 ? 'schaut zu' : 'schauen zu'}` : '',
  ]
    .filter(Boolean)
    .join(', ')
}
