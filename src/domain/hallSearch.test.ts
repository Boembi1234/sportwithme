import { describe, expect, it } from 'vitest'
import { keyWords, queriesFor, rateHits, readPlace, type RawPlace } from './hallSearch'

// Echte Antworten der Ortssuche von swisstopo, auf das Nötige gekürzt
const gaz = (kind: string, name: string, canton: string, town: string, lat: number, lon: number): RawPlace => ({
  label: `<i>${kind}</i> <b>${name}</b> (${canton}) - ${town}`,
  origin: 'gazetteer',
  lat,
  lon,
})
const GARTENHOF = gaz('Schul- und Hochschulareal', 'Schulhaus Gartenhof', 'BL', 'Allschwil', 47.54953, 7.54428)
const FRIBOURG = [
  gaz('Gebaeude', 'Stade St-Léonard', 'FR', 'Fribourg', 46.81632, 7.15345),
  gaz('Offenes Gebaeude', 'Stade St-Léonard', 'FR', 'Fribourg', 46.81631, 7.1534),
  gaz('Gebaeude', 'Patinoire de St-Léonard Piste 2', 'FR', 'Fribourg', 46.81763, 7.15665),
]
const HALLE = gaz('Gebaeude', 'Halle Omnisport Saint-Léonard', 'FR', 'Fribourg', 46.8172, 7.1555)

describe('queriesFor', () => {
  it('lässt Hallenteile weg und hängt den Ort an, wenn er fehlt', () => {
    expect(queriesFor({ name: 'Schulhaus Ruopigen 3fach', city: 'Luzern' })).toEqual(['Schulhaus Ruopigen Luzern', 'ruopigen Luzern'])
    expect(queriesFor({ name: 'Mehrzweckhalle Altendorf', city: 'Altendorf' })).toEqual(['Mehrzweckhalle Altendorf'])
  })

  it('sucht auch nach der Strasse aus dem Kalender', () => {
    expect(queriesFor({ name: 'Turnhalle', city: 'Uster', street: 'Sportweg 5' })).toContain('Sportweg 5 Uster')
  })
})

describe('rateHits', () => {
  it('nimmt das Schulhaus mit demselben Namen im selben Ort', () => {
    const { sure } = rateHits({ name: 'Schulhaus Gartenhof', city: 'Allschwil' }, [GARTENHOF])
    expect(sure).toMatchObject({ name: 'Schulhaus Gartenhof', kind: 'Schulareal', canton: 'BL', lat: 47.54953 })
  })

  it('setzt nichts in einer anderen Gemeinde', () => {
    expect(rateHits({ name: 'Schulhaus Gartenhof', city: 'Basel' }, [GARTENHOF])).toEqual({ sure: null, hits: [] })
  })

  it('hält Stadion, Eishalle und Sporthalle am selben Ort auseinander', () => {
    const query = { name: 'Site sportif St-Léonard', city: 'Fribourg' }
    expect(rateHits(query, FRIBOURG).sure).toBeNull()
    expect(rateHits(query, FRIBOURG).hits.map((h) => h.name)).toContain('Stade St-Léonard')
    expect(rateHits(query, [...FRIBOURG, HALLE]).sure?.name).toBe('Halle Omnisport Saint-Léonard')
  })

  it('fragt nach, wenn es denselben Namen zweimal gibt', () => {
    const twice = [gaz('Gebaeude', 'Turnhalle Dorf', 'ZH', 'Uster', 47.35, 8.72), gaz('Schul- und Hochschulareal', 'Schulhaus Dorf', 'ZH', 'Uster', 47.36, 8.73)]
    const { sure, hits } = rateHits({ name: 'Sporthalle Dorf', city: 'Uster' }, twice)
    expect(sure).toBeNull()
    expect(hits).toHaveLength(2)
  })

  it('ist bei Quartier, Schiessanlage und Namen ohne Eigenwort nicht sicher', () => {
    expect(rateHits({ name: 'Creusets', city: 'Sion' }, [gaz('Quartier', 'Creusets', 'VS', 'Sion', 46.2265, 7.3461)])).toMatchObject({ sure: null, hits: [{ kind: 'Quartier' }] })
    expect(rateHits({ name: 'Sporthalle Oberseen', city: 'Winterthur' }, [gaz('Gebaeude', 'Winterthur Oberseen 50m', 'ZH', 'Winterthur', 47.47656, 8.77847)]).hits).toEqual([])
    expect(rateHits({ name: 'Salle sportive', city: 'Boncourt' }, [gaz('Gebaeude', 'Salle polyvalente', 'JU', 'Boncourt', 47.49, 7.01)])).toEqual({ sure: null, hits: [] })
  })

  it('nimmt die genaue Adresse aus dem Kalender', () => {
    const address: RawPlace = { label: 'Sportweg 5 <b>8610 Uster</b>', origin: 'address', lat: 47.35, lon: 8.72 }
    expect(rateHits({ name: 'Turnhalle', city: 'Uster', street: 'Sportweg 5' }, [address]).sure).toMatchObject({ kind: 'Adresse', town: 'Uster', canton: null })
    expect(rateHits({ name: 'Turnhalle', city: 'Uster', street: 'Sportweg 7' }, [address]).sure).toBeNull()
  })
})

describe('Bausteine', () => {
  it('behält nur, was die Halle ausmacht', () => {
    expect(keyWords('Dreifachsporthalle Im Birch A', 'Zürich')).toEqual(['birch'])
  })
  it('übergeht Haltestellen und Parkplätze', () => {
    expect(readPlace({ label: '<i>Bus</i> <b>Luzern, Ruopigen Schulhaus</b>', origin: 'haltestellen', lat: 47, lon: 8 })).toBeNull()
    expect(readPlace(gaz('Oeffentliches Parkplatzareal', 'P+Rail Bernex, Vailly', 'GE', 'Bernex', 46.17, 6.06))).toBeNull()
  })
})
