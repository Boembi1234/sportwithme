import type { World } from './world'

export type BadgeIcon = 'stamp' | 'buildings' | 'medal' | 'map' | 'heart' | 'users' | 'lightning' | 'hands'

export interface Badge {
  id: string
  title: string
  description: string
  icon: BadgeIcon
  progress: number
  target: number
  earned: boolean
}

function badge(id: string, title: string, description: string, icon: BadgeIcon, progress: number, target: number): Badge {
  return { id, title, description, icon, progress: Math.min(progress, target), target, earned: progress >= target }
}

/** Abzeichen der angemeldeten Person, abgeleitet aus ihren Check-ins */
export function myBadges(world: World): Badge[] {
  return badgesFor(world, world.me.id)
}

/** Abzeichen einer beliebigen Person aus der Crew */
export function badgesFor(world: World, userId: string): Badge[] {
  const mine = world.standings.get(userId) ?? { checkIns: [], collection: { venues: new Set(), sports: new Set(), cantons: new Set() } }
  const visitsPerVenue = new Map<string, number>()
  const scoredPerDay = new Map<string, number>()
  let friendMatches = 0
  let mostFriends = 0
  for (const { checkIn, score } of mine.checkIns) {
    const info = world.matchById.get(checkIn.matchId)!
    visitsPerVenue.set(info.venue.id, (visitsPerVenue.get(info.venue.id) ?? 0) + 1)
    if (!score.unscored) scoredPerDay.set(info.day, (scoredPerDay.get(info.day) ?? 0) + 1)
    if (info.friendsPlaying.length > 0) friendMatches += 1
    mostFriends = Math.max(mostFriends, info.friendsCheckedIn.length)
  }
  const max = (values: Iterable<number>) => Math.max(0, ...values)

  return [
    badge('first', 'Erster Stempel', 'Ein Spiel besucht', 'stamp', mine.checkIns.length, 1),
    badge('venues', 'Hallenrunde', '10 Hallen gesammelt', 'buildings', mine.collection.venues.size, 10),
    badge('sports', 'Vier gewinnt', 'Alle vier Sportarten gesehen', 'medal', mine.collection.sports.size, 4),
    badge('cantons', 'Grenzgänger', 'Spiele in 3 Kantonen besucht', 'map', mine.collection.cantons.size, 3),
    badge('regular', 'Stammgast', '3 Spiele in derselben Halle', 'heart', max(visitsPerVenue.values()), 3),
    badge('support', 'Fanblock', '5 Spiele von Freunden besucht', 'hands', friendMatches, 5),
    badge('group', 'Gruppenreise', 'Mit 3 Freunden am selben Spiel', 'users', mostFriends, 3),
    badge('triple', 'Dreierpack', '3 Spiele an einem Tag', 'lightning', max(scoredPerDay.values()), 3),
  ]
}
