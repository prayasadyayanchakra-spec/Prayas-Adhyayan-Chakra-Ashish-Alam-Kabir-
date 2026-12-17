import Image from "next/image";
import { notFound } from "next/navigation";
import Marketplace from "@/components/Marketplace";

const marketplaceScopes = ["prayas-publications", "prayas-book-rally", "amar-pathar"];

const wings: Record<string, { name: string; description: string; image: string }> = {
  "prayas-computer-education-centre": {
    name: "Computer Education Center",
    description: "Technology learning that supports modern education.",
    image: "/images/COMPUTER/COMPUTERLOGO.jpg",
  },
  "prayas-chitrakala-bidyalay": {
    name: "Bokakhat Chitrakala Bidyalay",
    description: "Arts education and visual expression for young learners.",
    image: "/images/Chitrakala/chitrakala-logo.jpeg",
  },
  "prayas-sangeet-kala-academy": {
    name: "Sangeet Kala Academy",
    description: "Music and cultural education rooted in local heritage.",
    image: "/images/SANGEET/SANGEETKALA.webp",
  },
  "prayas-kabya-kanan": {
    name: "Prayas Kabya Kanon",
    description: "A space for poetry, language, and literary expression.",
    image: "/images/KABYA%20KANAN/KABYAKANAN.jpg",
  },
};

export default async function InitiativePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (marketplaceScopes.includes(slug)) return <Marketplace scope={slug} />;
  const wing = wings[slug];
  if (!wing) notFound();

  return (
    <main className="wing-portal">
      <header className="wing-portal-header">
        <a href="/" className="wing-portal-brand">
          <Image src="/images/Prayas/logo.jpg" alt="" width={42} height={42} />
          <span>Prayas Adhyayan Chakra<small>Learning · Culture · Community</small></span>
        </a>
        <a href="/#wings">← Back to wings</a>
      </header>
      <section className="wing-portal-hero">
        <div>
          <p className="pac-kicker">A Prayas Adhyayan Chakra wing</p>
          <h1>{wing.name}</h1>
          <p>{wing.description}</p>
          <div className="wing-portal-actions">
            <a className="pac-button pac-button-dark" href="/login">Portal login <span>↗</span></a>
            <a href="/#about-us">About PACB <span>↗</span></a>
          </div>
        </div>
        <div className="wing-portal-mark"><Image src={wing.image} alt={`${wing.name} logo`} fill sizes="(max-width: 760px) 80vw, 36vw" /></div>
      </section>
      <section className="wing-portal-note">
        <p className="pac-kicker">Learning beyond the classroom</p>
        <h2>Explore. Practice. <em>Grow together.</em></h2>
        <p>{wing.description} This program is part of PACB's commitment to education and cultural preservation in Assam.</p>
      </section>
      <footer className="wing-portal-footer"><span>© {new Date().getFullYear()} Prayas Adhyayan Chakra</span><a href="/">Return to the main site <span>↗</span></a></footer>
    </main>
  );
}
