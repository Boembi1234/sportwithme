import { Component, type ReactNode } from 'react'
import { Button } from './Button'

/** Fängt Abstürze ab: statt einer weissen Seite ein Satz und ein Weg zurück */
export class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto flex min-h-dvh max-w-[430px] flex-col justify-center px-4">
        <h1 className="t-display">Da ist etwas schiefgelaufen</h1>
        <p className="t-body mt-2 text-ink-2">Lade die App neu. Was du schon gespeichert hast, ist noch da.</p>
        {/* Zur Startseite, damit dieselbe Stelle nicht gleich wieder abstürzt */}
        <Button variant="primary" className="mt-6" onClick={() => window.location.replace('/')}>
          Neu laden
        </Button>
      </main>
    )
  }
}
