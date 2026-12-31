import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Hero, HowItWorks, StatsBar, Testimonials, FinalCTA, Footer } from '@/components/landing';
import { getVerifiedSession } from '@/lib/session';

export default async function Page() {
  const cookieStore = await cookies();
  const session = getVerifiedSession(cookieStore);

  if (session) {
    redirect('/home');
  }

  return (
    <main className="flex min-h-screen flex-col">
      <Hero />
      <HowItWorks />
      <StatsBar />
      <Testimonials />
      <FinalCTA />
      <Footer />
    </main>
  );
}
