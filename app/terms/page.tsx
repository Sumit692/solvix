import Link from "next/link"
import { ArrowLeft, Leaf } from "lucide-react"

export const metadata = {
  title: "Terms of Service — Solvix",
  description: "Terms governing the use of the Solvix renewable energy planning platform.",
}

export default function TermsPage() {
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
          <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
          <p className="text-sm text-muted-foreground">Last updated: December 2026</p>
        </div>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">1. Planning Estimates Only</h2>
          <p>
            Solvix provides preliminary renewable energy feasibility estimates, terrain
            visualizations, and financial projections for educational and planning purposes. Output
            figures, payback periods, incentives, and equipment layouts are not certified
            engineering designs, binding quotes, or financial advice.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">2. Independent Verification</h2>
          <p>
            Before purchasing equipment or committing capital, always confirm structural capacity,
            local grid-interconnection rules, utility tariffs, shading, and applicable government
            subsidies with a licensed renewable energy engineer or installer.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">3. External Data Availability</h2>
          <p>
            Live weather, solar irradiance, elevation, and geocoding rely on third-party APIs
            (such as Open-Meteo and OpenStreetMap). When an external service is unavailable, Solvix
            may display clearly labeled fallback estimates.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">4. Acceptable Use</h2>
          <p>
            You agree not to misuse API endpoints, attempt to bypass authentication controls, or
            violate the usage policies of integrated mapping and weather providers.
          </p>
        </section>
      </div>
    </main>
  )
}
