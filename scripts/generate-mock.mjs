// Erzeugt Spiele, Zusagen und vergangene Check-ins aus den Stammdaten.
// Deterministisch (fester Seed), damit das Ergebnis eingecheckt werden kann.
//
// Spiele sind relativ zur laufenden Woche gespeichert: `week` 0 ist die
// Woche, in der die App geöffnet wird (Montag bis Sonntag), `weekday` 0 ist
// Montag. So bleibt der Wochenrhythmus (viel am Wochenende) immer stimmig.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../src/data/mock')
const read = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
const write = (f, data) => writeFileSync(join(dir, f), JSON.stringify(data, null, 1) + '\n')

const venues = read('venues.json')
const leagues = read('leagues.json')
const teams = read('teams.json')
const users = read('users.json')

const venueById = Object.fromEntries(venues.map((v) => [v.id, v]))
const leagueById = Object.fromEntries(leagues.map((l) => [l.id, l]))
const teamById = Object.fromEntries(teams.map((t) => [t.id, t]))

function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rng = mulberry32(20261215)
const pick = (arr) => arr[Math.floor(rng() * arr.length)]
const shuffle = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const int = (min, max) => min + Math.floor(rng() * (max - min + 1))

// Übliche Anspielzeiten je Liga: [Wochentag (0 = Mo), Zeit, Gewicht]
const SLOTS = {
  'fb-sl': [[5, '18:00', 3], [5, '20:30', 3], [6, '14:00', 2], [6, '16:30', 3], [2, '20:30', 1]],
  'fb-chl': [[4, '19:30', 3], [4, '20:15', 2], [5, '18:00', 2], [6, '14:15', 1]],
  'fb-pl': [[5, '16:00', 3], [5, '17:30', 2], [6, '14:30', 2], [2, '20:00', 1]],
  'fb-1l': [[5, '16:00', 3], [5, '17:00', 3], [6, '14:30', 2], [6, '15:00', 1], [2, '20:00', 1]],
  'uh-lupl-m': [[5, '17:00', 2], [5, '19:00', 3], [5, '19:30', 2], [6, '16:00', 3], [6, '17:00', 2], [4, '19:30', 1]],
  'uh-lupl-f': [[5, '16:00', 2], [5, '18:00', 3], [6, '14:00', 2], [6, '17:00', 3], [3, '19:30', 1]],
  'uh-nlb-m': [[5, '18:00', 3], [5, '19:00', 3], [6, '16:00', 3], [4, '20:00', 1]],
  'hb-qhl': [[2, '19:30', 2], [3, '19:30', 2], [5, '18:00', 3], [5, '19:30', 1], [6, '16:00', 3]],
  'hb-spl1': [[5, '16:00', 3], [5, '18:00', 2], [6, '15:00', 2], [2, '20:00', 1]],
  'hb-nlb-m': [[5, '17:30', 3], [5, '19:30', 3], [6, '17:00', 1], [1, '20:15', 1]],
  'vb-nla-f': [[5, '17:00', 3], [5, '18:00', 2], [6, '15:00', 2], [6, '16:00', 2], [3, '19:30', 1]],
  'vb-nlb-f': [[5, '15:00', 2], [5, '17:00', 3], [6, '14:00', 2], [6, '16:00', 2], [3, '20:15', 1]],
}

const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))

// Samstag ist der Hauptspieltag; Sonntag und Wochentage etwas anheben,
// damit auch unter der Woche Spiele auf der Karte stehen.
const dayFactor = (weekday) => (weekday === 5 ? 1 : weekday === 6 ? 1.6 : 2.2)

function weighted(slots) {
  const total = slots.reduce((s, x) => s + x[2] * dayFactor(x[0]), 0)
  let r = rng() * total
  for (const s of slots) {
    r -= s[2] * dayFactor(s[0])
    if (r <= 0) return s
  }
  return slots[slots.length - 1]
}

function result(sport) {
  if (sport === 'fussball') return { home: int(0, 3), away: int(0, 3) }
  if (sport === 'unihockey') {
    const home = int(2, 9)
    let away = int(2, 9)
    if (home === away) {
      away += 1
      return { home, away, note: rng() < 0.5 ? 'n.V.' : 'n.P.' }
    }
    return { home, away }
  }
  if (sport === 'handball') return { home: int(23, 36), away: int(23, 36) }
  const loser = int(0, 2)
  return rng() < 0.55 ? { home: 3, away: loser } : { home: loser, away: 3 }
}

const FIRST_WEEK = -8
const LAST_WEEK = 2
const matches = []

for (let week = FIRST_WEEK; week <= LAST_WEEK; week++) {
  const busyTeams = new Set()
  const booked = [] // { venueId, weekday, start }
  let n = 0

  for (const home of shuffle(teams.filter((t) => t.venueId))) {
    if (busyTeams.has(home.id)) continue
    if (rng() > 0.93) continue

    const opponents = teams.filter(
      (t) => t.leagueId === home.leagueId && t.id !== home.id && !busyTeams.has(t.id),
    )
    if (opponents.length === 0) continue
    const away = pick(opponents)
    const venue = venueById[home.venueId]

    let slot = null
    for (let attempt = 0; attempt < 12 && !slot; attempt++) {
      const [weekday, time] = weighted(SLOTS[home.leagueId])
      const clash = booked.some(
        (b) =>
          b.venueId === venue.id &&
          b.weekday === weekday &&
          (venue.kind === 'stadion' || Math.abs(b.start - minutes(time)) < 150),
      )
      if (!clash) slot = { weekday, time }
    }
    if (!slot) continue

    busyTeams.add(home.id)
    busyTeams.add(away.id)
    booked.push({ venueId: venue.id, weekday: slot.weekday, start: minutes(slot.time) })

    const sport = leagueById[home.leagueId].sport
    const match = {
      id: `${week < 0 ? 'p' + -week : 'w' + week}-${String(++n).padStart(2, '0')}`,
      leagueId: home.leagueId,
      homeTeamId: home.id,
      awayTeamId: away.id,
      venueId: venue.id,
      week,
      weekday: slot.weekday,
      time: slot.time,
    }
    if (week < 0) match.result = result(sport)
    matches.push(match)
  }
}

matches.sort((a, b) => a.week - b.week || a.weekday - b.weekday || a.time.localeCompare(b.time))

const sportOf = (m) => leagueById[m.leagueId].sport
const playsIn = (user, m) => user.teamIds.includes(m.homeTeamId) || user.teamIds.includes(m.awayTeamId)

// Vorlieben der Freunde: bevorzugte Sportarten und wie oft sie unterwegs sind.
const TASTE = {
  me: { sports: ['unihockey', 'fussball'], past: 10, upcoming: 2 },
  lena: { sports: ['unihockey', 'handball'], past: 9, upcoming: 4 },
  jonas: { sports: ['fussball', 'unihockey'], past: 7, upcoming: 4 },
  sara: { sports: ['volleyball', 'handball', 'unihockey'], past: 8, upcoming: 4 },
  luca: { sports: ['fussball', 'handball', 'unihockey', 'volleyball'], past: 15, upcoming: 6 },
  nina: { sports: ['handball', 'unihockey', 'fussball'], past: 11, upcoming: 5 },
  tim: { sports: ['fussball'], past: 5, upcoming: 3 },
}
// Meine Sammlung bleibt absichtlich klein, damit es viel Neues zu entdecken gibt.
const MY_VENUES = ['hardau', 'letzigrund', 'axa', 'ruebisbach', 'schuetzenwiese', 'bbc', 'buchholz']

function choose(user, pool, count, companions) {
  const taste = TASTE[user.id]
  const chosen = []
  const candidates = shuffle(pool.filter((m) => !playsIn(user, m)))
  // Zuerst Spiele, an denen schon jemand aus dem Freundeskreis ist
  const withFriends = candidates.filter((m) => companions.has(m.id) && taste.sports.includes(sportOf(m)))
  const liked = candidates.filter((m) => taste.sports.includes(sportOf(m)))
  for (const m of [...withFriends.slice(0, Math.ceil(count / 3)), ...liked, ...candidates]) {
    if (chosen.length >= count) break
    if (chosen.includes(m)) continue
    // nicht zwei Spiele gleichzeitig
    if (chosen.some((c) => c.week === m.week && c.weekday === m.weekday && Math.abs(minutes(c.time) - minutes(m.time)) < 150)) continue
    chosen.push(m)
  }
  return chosen
}

// Vergangene Check-ins
const past = matches.filter((m) => m.week < 0)
const checkins = []
const visited = new Set()
const order = ['luca', 'nina', 'lena', 'sara', 'jonas', 'tim', 'me']
for (const id of order) {
  const user = users.find((u) => u.id === id)
  const pool = id === 'me' ? past.filter((m) => MY_VENUES.includes(m.venueId) && TASTE.me.sports.includes(sportOf(m))) : past
  for (const m of choose(user, pool, TASTE[id].past, visited)) {
    checkins.push({ userId: id, matchId: m.id })
    visited.add(m.id)
  }
}
const matchIndex = Object.fromEntries(matches.map((m, i) => [m.id, i]))
checkins.sort((a, b) => matchIndex[a.matchId] - matchIndex[b.matchId] || a.userId.localeCompare(b.userId))

// Zusagen für kommende Spiele ("Ich gehe hin")
const upcoming = matches.filter((m) => m.week >= 0)
const attendances = []
const planned = new Set()
for (const id of order) {
  const user = users.find((u) => u.id === id)
  // Woche 1 liegt immer im 14-Tage-Fenster, darum dort die meisten Zusagen.
  const pool = id === 'me' ? upcoming.filter((m) => m.week === 1) : upcoming
  for (const m of choose(user, pool, TASTE[id].upcoming, planned)) {
    attendances.push({ userId: id, matchId: m.id })
    planned.add(m.id)
  }
}
attendances.sort((a, b) => matchIndex[a.matchId] - matchIndex[b.matchId] || a.userId.localeCompare(b.userId))

// Spielberichte: Wer selbst spielt, hält nach dem Spiel seine Werte fest.
// Steht am Schluss, damit Spiele, Check-ins und Zusagen davon unberührt bleiben.
const weightedPick = (values) => pick(values)
const STATS = {
  unihockey: () => ({ goals: weightedPick([0, 0, 0, 1, 1, 1, 2, 2, 3]), assists: weightedPick([0, 0, 1, 1, 1, 2, 3]), penalty: weightedPick([0, 0, 0, 0, 2, 2, 4]) }),
  fussball: () => ({ goals: weightedPick([0, 0, 0, 0, 1, 1, 2]), assists: weightedPick([0, 0, 0, 1, 1]), cards: weightedPick([0, 0, 0, 0, 1]) }),
  handball: () => ({ goals: int(0, 8), assists: int(0, 4), penalty: weightedPick([0, 0, 0, 1, 1, 2]) }),
  volleyball: () => ({ points: int(5, 19), aces: int(0, 4), blocks: int(0, 5) }),
}
const NOTES = {
  win: shuffle([
    'So darf es weitergehen.',
    'Spät gedreht, das Team hat nie aufgegeben.',
    'Endlich wieder ein Sieg.',
    'Starke Leistung von allen, hinten kaum etwas zugelassen.',
    'Zäher Start, am Ende verdient.',
    'Drei Punkte, mehr zählt heute nicht.',
    'Danke allen, die in der Halle waren.',
    'Schön war es nicht, gewonnen haben wir trotzdem.',
  ]),
  loss: shuffle([
    'Abhaken, nächste Woche geht es weiter.',
    'Chancen waren da, genutzt haben wir sie nicht.',
    'Zu viele einfache Fehler.',
    'Gut gestartet, dann den Faden verloren.',
    'Der Gegner war heute einfach besser.',
    'Bis zur Hälfte dran, danach ging nichts mehr.',
    'Das müssen wir im Training anschauen.',
    'Knapp daneben. Ärgerlich.',
  ]),
}
// Reihum, damit sich Notizen nicht direkt wiederholen
const noteIndex = { win: 0, loss: 0 }
const nextNote = (kind) => NOTES[kind][noteIndex[kind]++ % NOTES[kind].length]
const reports = []
const applause = []
const players = users.filter((u) => u.teamIds.length > 0)
for (const user of players) {
  const own = past.filter((m) => playsIn(user, m))
  own.forEach((m, index) => {
    const latest = index === own.length - 1
    // Mein letztes Spiel bleibt offen, damit sich der Bericht in der Demo schreiben lässt
    if (user.isMe && latest) return
    if (!user.isMe && !latest && rng() > 0.8) return
    const home = user.teamIds.includes(m.homeTeamId)
    const won = home ? m.result.home > m.result.away : m.result.away > m.result.home
    const report = { userId: user.id, matchId: m.id, stats: STATS[sportOf(m)]() }
    if (rng() < 0.6) report.note = nextNote(won ? 'win' : 'loss')
    reports.push(report)
  })
}
for (const matchId of new Set(reports.map((r) => r.matchId))) {
  const authors = reports.filter((r) => r.matchId === matchId).map((r) => r.userId)
  for (const user of shuffle(users.filter((u) => !authors.includes(u.id))).slice(0, int(0, 5))) {
    applause.push({ userId: user.id, matchId })
  }
}
reports.sort((a, b) => matchIndex[a.matchId] - matchIndex[b.matchId] || a.userId.localeCompare(b.userId))
applause.sort((a, b) => matchIndex[a.matchId] - matchIndex[b.matchId] || a.userId.localeCompare(b.userId))

write('matches.json', matches)
write('checkins.json', checkins)
write('attendances.json', attendances)
write('reports.json', reports)
write('applause.json', applause)

// Eine offene Einladung an mich, damit sich das Antworten zeigen lässt
const lena = users.find((u) => u.id === 'lena')
const lenaNext = upcoming.find((m) => m.week >= 1 && playsIn(lena, m))
write('invitations.json', lenaNext ? [{ fromUserId: 'lena', toUserId: 'me', matchId: lenaNext.id }] : [])

const perWeek = {}
for (const m of matches) perWeek[m.week] = (perWeek[m.week] ?? 0) + 1
console.log('Spiele pro Woche:', perWeek)
console.log('Spiele gesamt:', matches.length, '| Check-ins:', checkins.length, '| Zusagen:', attendances.length, '| Berichte:', reports.length, '| Applaus:', applause.length)
const used = new Set(matches.filter((m) => m.week >= 0).map((m) => m.venueId))
console.log('Hallen mit kommenden Spielen:', used.size, 'von', venues.length)
void teamById
