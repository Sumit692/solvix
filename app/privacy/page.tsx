import Link from "next/link"
import { ArrowLeft, Leaf } from "lucide-react"

export const metadata = {
  title: "Privacy Policy — Solvix",
  description: "How Solvix handles account, location, and energy planning data.",
}

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="container max-w-3xl mx-auto px-6 py-12 space-y-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 font-semibold text-lg">
            <Leaf className="h-5 w-5 text-primary" />
            Solvix
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back home
          </Link>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: December 2026</p>
        </div>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">1. Information We Process</h2>
          <p>
            When you create an account or sign in, Solvix uses your configured authentication
            provider (Supabase email/password or Auth0 Google OAuth) to verify your identity and
            stores a signed, HTTP-only session cookie (<code className="text-foreground">Solvix_auth</code>)
            containing your basic profile identifier, name, and email.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">2. Location &amp; Planning Data</h2>
          <p>
            When you draw a site polygon or search for an address, coordinates are sent to
            OpenStreetMap Nominatim (geocoding) and Open-Meteo (weather, solar irradiance, and
            elevation data) solely to generate site estimates. Saved plans are stored locally in
            your browser via <code className="text-foreground">localStorage</code>.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">3. Third-Party Services</h2>
          <p>
            Map tiles may be requested from OpenStreetMap, CartoDB, Esri World Imagery, and
            OpenTopoMap. If configured by the deployment owner, Mapbox Static Images may be used
            for rooftop satellite previews.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">4. Your Controls</h2>
          <p>
            You can delete saved plans directly from the dashboard or plan overview page, clear
            your browser storage to remove all locally persisted drafts, and sign out at any time
            to clear your session cookie.
          </p>
        </section>
      </div>
    </main>
  )
}
