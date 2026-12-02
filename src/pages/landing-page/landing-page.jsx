import Bestiary from '../../components/landing/bestiary/bestiary.jsx'
import BugTypes from '../../components/landing/bug-types/bug-types.jsx'
import Compare from '../../components/landing/compare/compare.jsx'
import CtaBand from '../../components/landing/cta-band/cta-band.jsx'
import Faq from '../../components/landing/faq/faq.jsx'
import Features from '../../components/landing/features/features.jsx'
import Hero from '../../components/landing/hero/hero.jsx'
import HowItWorks from '../../components/landing/how-it-works/how-it-works.jsx'
import TryIt from '../../components/landing/try-it/try-it.jsx'
import Marquee from '../../components/landing/marquee/marquee.jsx'
import Modes from '../../components/landing/modes/modes.jsx'
import Quests from '../../components/landing/quests/quests.jsx'
import SiteFooter from '../../components/landing/site-footer/site-footer.jsx'
import SiteHeader from '../../components/landing/site-header/site-header.jsx'
import '../../components/landing/landing.css'
import { useRef } from 'react'
import { useRevealOnce } from '../../lib/reveal.js'

// The public landing, "Ardósia": the hero and the CTA band sit over shaders; everything you
// read (how it works, the FAQ) sits on calm panels.
export default function LandingPage() {
  const page = useRef(null)
  // Panels fade up 8px the first time they come into view (landing.css, "Reveals").
  useRevealOnce(page, '.lp-reveal', 'lp-js')
  return (
    <div ref={page} className="lp min-h-screen overflow-x-clip">
      <SiteHeader />
      <main>
        <Hero />
        <Marquee />
        <TryIt />
        <Modes />
        <HowItWorks />
        <Bestiary />
        <Compare />
        <Features />
        <BugTypes />
        <Quests />
        <Faq />
        <CtaBand />
      </main>
      <SiteFooter />
    </div>
  )
}
