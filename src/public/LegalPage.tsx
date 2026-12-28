import { useEffect, useState, type ReactNode } from 'react'
import { OPERATOR } from '../domain/operator'
import { Sheet } from '../ui/Sheet'

export type LegalDoc = 'datenschutz' | 'regeln' | 'kontakt'

export const LEGAL_TITLE: Record<LegalDoc, string> = { datenschutz: 'Datenschutz', regeln: 'Regeln', kontakt: 'Kontakt' }

/** /datenschutz, /regeln und /kontakt: ohne Konto lesbar, auch für den App Store */
export function legalDocFromPath(path = window.location.pathname): LegalDoc | null {
  const name = path.replace(/^\/|\/$/g, '')
  return Object.hasOwn(LEGAL_TITLE, name) ? (name as LegalDoc) : null
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="t-body-strong">{title}</h3>
      <div className="t-body mt-1 flex flex-col gap-2 text-ink-2">{children}</div>
    </section>
  )
}

const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="flex list-disc flex-col gap-2 pl-5">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
)

const Mail = () => (
  <a href={`mailto:${OPERATOR.mail}`} className="font-semibold text-ink underline underline-offset-2">
    {OPERATOR.mail}
  </a>
)

/** Wie man uns erreicht; ohne hinterlegte Adresse nur über die App */
const Reach = () => (OPERATOR.mail ? <>Schreib an <Mail />.</> : <>Schreib uns in der App unter Profil, «Feedback geben».</>)

function Privacy() {
  return (
    <>
      <p className="t-body mt-2 text-ink-2">
        Sportwithme zeigt keine Werbung, verkauft keine Daten und verfolgt dich nicht über andere Apps oder Websites.
      </p>
      {OPERATOR.name && (
        <Part title="Wer verantwortlich ist">
          <p>
            {OPERATOR.name}
            {OPERATOR.address && `, ${OPERATOR.address}`}
          </p>
        </Part>
      )}
      <Part title="Was wir speichern">
        <List
          items={[
            'Dein Konto: Name, E-Mail und ein verschlüsselter Abdruck deines Passworts. Das Passwort selbst kennen wir nicht.',
            'Was du einträgst: Profilbild, Teams, Spiele, Resultate, deine Werte, Wettkämpfe, Zusagen, Check-ins, Fotos, Notizen und Kommentare.',
            'Mit wem du verbunden bist: Freunde, Anfragen, Einladungen, wem du folgst, wen du anfeuerst und wen du blockiert hast.',
            'Was du uns schickst: Feedback und Meldungen.',
            'An welchen Tagen du die App geöffnet hast. So sehen wir, ob sie genutzt wird.',
            'Wenn du Mitteilungen einschaltest: die Adresse deines Geräts beim Push-Dienst und was du abgestellt hast. Schaltest du sie aus, löschen wir die Adresse.',
          ]}
        />
      </Part>
      <Part title="Wer was sieht">
        <List
          items={[
            'Deine Freunde sehen deine Spiele, Wettkämpfe, Zusagen, Check-ins, Fotos, Notizen und Kommentare. Nennst du jemanden als Begleitung, sehen das eure gemeinsamen Freunde. Die Person kann sich wieder entfernen.',
            'Teamkollegen, mit denen du nicht befreundet bist, sehen nur deine Spiele und Resultate. Von einem Wettkampf sehen sie Sportart, Name, Tag, Startzeit und Resultat.',
            'Feuerst du jemanden an, sehen das alle, die den Einsatz sehen. Deinen Satz dazu lesen nur die Person und eure gemeinsamen Freunde.',
            'Alle mit Konto können deinen Namen, dein Profilbild und deine Teams sehen. In der Suche finden dich nur Freunde und Teamkollegen, ausser du stellst dein Profil auf öffentlich.',
            'Freunden deiner Freunde wirst du als Kontakt vorgeschlagen. Sie sehen, welche Freunde ihr gemeinsam habt.',
            'Einem öffentlichen Profil können alle mit Konto folgen. Wer dir folgt, sieht gleich viel wie Teamkollegen, also keine Fotos, Notizen und Check-ins. Du siehst, wer dir folgt, und kannst es beenden.',
            'Ohne Konto sieht man Teams, Spielpläne, Hallen und bei einem Spiel, wie viele Personen kommen, aber nicht wer. Wer deinen Einladungslink öffnet, sieht deinen Namen.',
            'Wer die Adresse deines Profilbilds kennt, kann es ohne Konto öffnen.',
          ]}
        />
      </Part>
      <Part title="Standort, Kamera und Fotos">
        <p>
          Dein Standort bleibt auf deinem Gerät. Wir brauchen ihn nur, um Spiele in deiner Nähe zuerst zu zeigen. Die Kamera liest QR-Codes direkt auf dem Gerät. Fotos bekommen wir nur, wenn du sie auswählst.
        </p>
      </Part>
      <Part title="Welche Dienste mitarbeiten">
        <List
          items={[
            'Supabase speichert Konten, Daten und Fotos auf Servern in Irland.',
            'Netlify liefert die App aus und sieht dabei technische Angaben wie IP-Adresse und Gerätetyp. Netlify ist eine Firma in den USA, diese Angaben können dort verarbeitet werden.',
            'OpenFreeMap liefert die Karten und sieht IP-Adresse und Kartenausschnitt.',
            'Für die Hallensuche fragen wir swisstopo (Bund) und Photon (komoot) nach dem Namen der Halle. Sie sehen den Suchtext und die IP-Adresse.',
            'Mitteilungen stellt der Push-Dienst deines Handys oder Browsers zu, zum Beispiel Apple, Google oder Mozilla. Der Inhalt ist verschlüsselt, der Dienst sieht nur, dass und wann etwas an dein Gerät geht.',
            'Spielpläne holen wir über den Kalender-Link bei den Verbänden, ohne Angaben zu dir.',
            ...(OPERATOR.mailService ? [`${OPERATOR.mailService} verschickt die Mail, wenn du ein neues Passwort brauchst.`] : []),
          ]}
        />
        <p>Google Maps, WhatsApp und andere Apps bekommen nur etwas, wenn du dort auf einen Link tippst oder etwas teilst.</p>
      </Part>
      <Part title="Auf deinem Gerät">
        <p>Die App merkt sich deine Anmeldung, deine Einstellungen und die zuletzt geladenen Daten, damit sie auch ohne Netz etwas zeigt. Mitteilungen können auf dem Sperrbildschirm stehen. Ob mit oder ohne Inhalt, stellst du im Handy ein. Cookies für Werbung gibt es nicht.</p>
      </Part>
      <Part title="Wie lange wir es behalten">
        <p>
          Gelöschte Kommentare und Beiträge sieht sofort niemand mehr, nach 30 Tagen sind sie ganz weg. Unter Einstellungen kannst du dein Konto löschen. Dann verschwinden dein Profil, deine Beiträge und deine Fotos sofort. Teams, Spiele und Hallen, die du erfasst hast, bleiben ohne deinen Namen für die anderen stehen.
        </p>
      </Part>
      <Part title="Deine Rechte">
        <p>
          Du kannst verlangen, dass wir dir deine Daten zeigen, herausgeben, berichtigen oder löschen. <Reach />
        </p>
        <p>Bist du mit unserer Antwort nicht einverstanden, kannst du dich in der Schweiz an den Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB) wenden, in der EU an deine Datenschutzbehörde.</p>
      </Part>
      <Part title="Alter">
        <p>Sportwithme ist für Personen ab 13 Jahren. Wer jünger als 16 ist, braucht das Einverständnis der Eltern.</p>
      </Part>
      <p className="t-meta mt-8 text-ink-2">Stand: 28. Dezember 2026</p>
    </>
  )
}

function Rules() {
  return (
    <>
      <p className="t-body mt-2 text-ink-2">Sie gelten für alle, die ein Konto haben. Für Hass und Belästigung gibt es keine Toleranz.</p>
      <Part title="Das gehört nicht hierher">
        <List
          items={[
            'Beleidigungen, Drohungen, Hass und Belästigung.',
            'Sexuelle Inhalte und Gewalt.',
            'Fotos von Personen, die das nicht möchten. Bei Kindern fragst du die Eltern.',
            'Falsche Namen, falsche Resultate und Werbung.',
          ]}
        />
      </Part>
      <Part title="Teams gehören allen">
        <p>Wer im Team ist, kann Name, Wappen und Spielplan ergänzen. Tritt nur Teams bei, zu denen du gehörst.</p>
      </Part>
      <Part title="Wenn dich etwas stört">
        <p>
          Tippe beim Beitrag, beim Kommentar oder beim Profil auf die drei Punkte. Dort kannst du es melden oder die Person blockieren. Wir prüfen jede Meldung so rasch wie möglich.
        </p>
        <p>Wer gegen die Regeln verstösst, dessen Beitrag entfernen wir. In schweren Fällen oder bei Wiederholung löschen wir das Konto.</p>
      </Part>
      <Part title="Alter">
        <p>Du bist mindestens 13 Jahre alt. Bist du jünger als 16, sind deine Eltern einverstanden.</p>
      </Part>
      <Part title="Ohne Gewähr">
        <p>Spielpläne und Resultate kommen von Verbänden und von euch. Sie können falsch oder veraltet sein. Verbindlich ist, was der Verband veröffentlicht.</p>
      </Part>
      <p className="t-meta mt-8 text-ink-2">Stand: 22. Dezember 2026</p>
    </>
  )
}

function Contact() {
  return (
    <>
      <p className="t-body mt-2 text-ink-2">
        Fragen, Probleme oder etwas, das nicht hierher gehört? <Reach />
      </p>
      {OPERATOR.name && (
        <Part title="Sportwithme">
          <p>
            {OPERATOR.name}
            {OPERATOR.address && `, ${OPERATOR.address}`}
          </p>
        </Part>
      )}
    </>
  )
}

export function LegalText({ doc }: { doc: LegalDoc }) {
  return (
    <div className="px-4 pb-8">
      <h2 className="t-display">{LEGAL_TITLE[doc]}</h2>
      {doc === 'datenschutz' ? <Privacy /> : doc === 'regeln' ? <Rules /> : <Contact />}
    </div>
  )
}

/** Derselbe Text in der App */
export function LegalSheet({ doc, onClose }: { doc: LegalDoc | null; onClose(): void }) {
  // Beim Schliessen bleibt der Text bis zum Ende der Bewegung stehen
  const [last, setLast] = useState<LegalDoc>('datenschutz')
  useEffect(() => {
    if (doc) setLast(doc)
  }, [doc])
  return (
    <Sheet open={doc !== null} onClose={onClose} label={LEGAL_TITLE[doc ?? last]}>
      <LegalText doc={doc ?? last} />
    </Sheet>
  )
}

/** Eigene Seite mit Adresse; in der App öffnet derselbe Text als Sheet */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <main className="mx-auto min-h-full max-w-[430px] bg-paper pt-[max(0.75rem,env(safe-area-inset-top))]">
      <a href="/" className="t-title flex h-11 items-center px-4">
        Sportwithme
      </a>
      <div className="mt-2">
        <LegalText doc={doc} />
      </div>
      <nav aria-label="Weitere Seiten" className="flex gap-4 border-t border-line px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {(Object.keys(LEGAL_TITLE) as LegalDoc[])
          .filter((d) => d !== doc)
          .map((d) => (
            <a key={d} href={`/${d}`} className="t-meta-strong flex h-11 items-center">
              {LEGAL_TITLE[d]}
            </a>
          ))}
      </nav>
    </main>
  )
}
