import Image from "next/image";
import NewsFeed from "@/components/NewsFeed";

const schools = [
  {
    name: "Bokakhat Jatiya Bidyalay",
    established: "Est. 2004",
    classes: "Pre-primary to XII",
    description: "PACB's flagship school, offering academic streams, modern labs, residential support, and a strong co-curricular program.",
    image: "/images/SCHOOLS/s1l.png",
    href: "/schools/bokakhat-jatiya-bidyalay",
  },
  {
    name: "Mohuramukh Jatiya Bidyalay",
    established: "Est. 2015",
    classes: "Pre-primary to X",
    description: "Founded to address the educational requirements of the Mohuramukh region with dedicated teaching and community-focused schooling.",
    image: "/images/SCHOOLS/s3l.jpg",
    href: "/schools/mohuramukh-jatiya-bidyalay",
  },
  {
    name: "Brahmaputra Jatiya Bidyalay",
    established: "Est. 2006",
    classes: "Pre-primary to X",
    description: "Located along the banks of the Dhansiri River in Rongagora, the school delivers comprehensive education to the local community.",
    image: "/images/SCHOOLS/s2l.png",
    href: "/schools/brahmaputra-jatiya-bidyalay",
  },
];

const wings = [
  { name: "Computer Education Center", description: "Technology learning that supports modern education.", image: "/images/COMPUTER/COMPUTERLOGO.jpg", href: "/initiatives/prayas-computer-education-centre" },
  { name: "Bokakhat Chitrakala Bidyalay", description: "Arts education and visual expression for young learners.", image: "/images/Chitrakala/chitrakala-logo.jpeg", href: "/initiatives/prayas-chitrakala-bidyalay" },
  { name: "Sangeet Kala Academy", description: "Music and cultural education rooted in local heritage.", image: "/images/SANGEET/SANGEETKALA.webp", href: "/initiatives/prayas-sangeet-kala-academy" },
  { name: "Prayas Kabya Kanon", description: "A space for poetry, language, and literary expression.", image: "/images/KABYA%20KANAN/KABYAKANAN.jpg", href: "/initiatives/prayas-kabya-kanan" },
];

const shops = [
  { name: "Amar Pathar", description: "Community, arts, and cultural preservation initiatives.", image: "/images/AAMAR%20POTHAR/AAMARPOTHAR.jpeg", href: "/initiatives/amar-pathar" },
  { name: "Prayas Book Rally", description: "A campaign promoting progressive literature and reading culture.", image: "/images/Prayas/PRAYAS%20BOOK%20RALLY.jpeg", href: "/initiatives/prayas-book-rally" },
  { name: "Publications", description: "In-house publication work supporting writers and public dialogue.", image: "/images/Prayas/logo.jpg", href: "/initiatives/prayas-publications" },
];

function Arrow() {
  return <span aria-hidden="true">↗</span>;
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <a className={`pac-brand${light ? " pac-brand-light" : ""}`} href="#home" aria-label="Prayas Adhyayan Chakra home">
      <Image src="/images/Prayas/logo.jpg" alt="" width={48} height={48} />
      <span>Prayas Adhyayan Chakra<small>প্ৰয়াস অধ্যয়ন চক্ৰ · PACB</small></span>
    </a>
  );
}

export default function Home() {
  return (
    <main className="pac-home">
      <header className="pac-header">
        <div className="pac-header-inner">
          <Brand />
          <nav className="pac-nav" aria-label="Main navigation">
            <a href="#home">Home</a>
            <a href="#news">News</a>
            <a href="#schools">Schools</a>
            <a href="#wings">Wings</a>
            <a href="#e-commerce">E-commerce</a>
            <a href="#about-us">About us</a>
          </nav>
          <a className="pac-login" href="/login">Portal login <Arrow /></a>
          <details className="pac-mobile-nav">
            <summary aria-label="Open navigation menu"><span /><span /><span /></summary>
            <nav aria-label="Mobile navigation">
              <a href="#home">Home</a>
              <a href="#news">News</a>
              <a href="#schools">Schools</a>
              <a href="#wings">Wings</a>
              <a href="#e-commerce">E-commerce</a>
              <a href="#about-us">About us</a>
              <a href="/login">Portal login</a>
            </nav>
          </details>
        </div>
      </header>

      <section className="pac-hero" id="home">
        <div className="pac-hero-copy">
          <p className="pac-kicker"><span /> Founded in 1996 in Bokakhat, Assam</p>
          <h1>Education that moves <em>communities forward.</em></h1>
          <p className="pac-hero-lede"><strong>Prayas Adhyayan Chakra</strong> (প্ৰয়াস অধ্যয়ন চক্ৰ, PACB henceforth) is a non-profit, non-governmental organization fostering social justice through education and cultural preservation.</p>
          <div className="pac-hero-actions">
            <a className="pac-button pac-button-dark" href="#about-us">Discover our story <Arrow /></a>
            <a className="pac-text-link" href="#schools">Explore our schools <span>↓</span></a>
          </div>
          <div className="pac-hero-values" aria-label="Our values">
            <span>Equality</span><i /><span>Justice</span><i /><span>Fraternity</span>
          </div>
        </div>
        <div className="pac-hero-art">
          <div className="pac-hero-photo">
            <Image src="/images/Prayas/prayas2.jpeg" alt="Students and community members at a Prayas Adhyayan Chakra event" fill priority sizes="(max-width: 760px) 100vw, 52vw" />
          </div>
          <div className="pac-hero-logo">
            <Image src="/images/Prayas/logo.jpg" alt="Prayas Adhyayan Chakra emblem" width={84} height={84} />
            <span>Learning<br />since 1996</span>
          </div>
          <span className="pac-hero-index">PACB · ASSAM · 01</span>
        </div>
      </section>

      <section className="pac-intro-strip" aria-label="About Prayas Adhyayan Chakra">
        <div className="pac-container pac-intro-inner">
          <p>Rooted in <strong>Bokakhat.</strong><br />Growing with <strong>every community.</strong></p>
          <p>Guided by the constitutional values of equality, justice, and fraternity, PACB works to create an equitable society, particularly alongside marginalized communities.</p>
          <a href="#about-us" aria-label="Read about Prayas Adhyayan Chakra">Our purpose <Arrow /></a>
        </div>
      </section>

      <NewsFeed />

      <section className="pac-section pac-schools" id="schools">
        <div className="pac-container">
          <div className="pac-section-heading">
            <div><p className="pac-kicker">Learning close to home</p><h2>Three schools.<br /><em>One shared promise.</em></h2></div>
            <p>Education rooted in care, curiosity, and community — from Bokakhat to the riverine communities of Assam.</p>
          </div>
          <div className="pac-school-grid">
            {schools.map((school, index) => (
              <article className="pac-school-card" key={school.name}>
                <a className="pac-school-image" href={school.href} aria-label={`Enter ${school.name}`}>
                  <Image src={school.image} alt={`${school.name} logo`} fill sizes="(max-width: 760px) 88vw, 33vw" />
                  <span className="pac-card-number">0{index + 1}</span>
                </a>
                <div className="pac-school-body">
                  <p className="pac-card-meta">{school.established}<span />{school.classes}</p>
                  <h3>{school.name}</h3>
                  <p className="pac-card-description">{school.description}</p>
                  <a className="pac-button pac-button-outline" href={school.href}>Enter school <Arrow /></a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="pac-section pac-wings" id="wings">
        <div className="pac-container">
          <div className="pac-section-heading">
            <div><p className="pac-kicker">Many ways to learn</p><h2>Our <em>wings</em></h2></div>
            <p>Spaces to explore technology, art, music, and the power of words.</p>
          </div>
          <div className="pac-wing-grid">
            {wings.map((wing, index) => (
              <article className="pac-wing-card" key={wing.name}>
                <div className="pac-wing-image"><Image src={wing.image} alt={`${wing.name} logo`} fill sizes="(max-width: 760px) 45vw, 24vw" /></div>
                <span className="pac-card-meta">WING 0{index + 1}</span>
                <h3>{wing.name}</h3>
                <p>{wing.description}</p>
                <a className="pac-round-link" href={wing.href} aria-label={`Enter ${wing.name}`}>Enter <Arrow /></a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="pac-commerce" id="e-commerce">
        <div className="pac-container">
          <div className="pac-commerce-top">
            <div><p className="pac-kicker">Ideas worth sharing</p><h2>Culture, carried <em>forward.</em></h2></div>
            <p>Discover community projects, progressive books, and publications that keep local voices in the conversation.</p>
          </div>
          <div className="pac-commerce-grid">
            {shops.map((shop) => (
              <a className="pac-commerce-card" href={shop.href} key={shop.name}>
                <div className="pac-commerce-image"><Image src={shop.image} alt={`${shop.name} logo`} fill sizes="(max-width: 760px) 88vw, 33vw" /></div>
                <div className="pac-commerce-copy"><h3>{shop.name}</h3><p>{shop.description}</p><span>Enter <Arrow /></span></div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="pac-about" id="about-us">
        <div className="pac-container">
          <div className="pac-about-heading">
            <div><p className="pac-kicker">A grassroots idea, growing since 1996</p><h2>Prayas Adhyayan<br /><em>Chakra</em></h2></div>
            <p className="pac-about-lede">PACB began as a grassroots study circle serving rural areas around Bokakhat, addressing the educational needs of economically disadvantaged children.</p>
          </div>

          <div className="pac-mission-grid">
            <div><p className="pac-kicker">Our mission</p><h3>Education with dignity.<br /><em>Culture with a future.</em></h3></div>
            <div>
              <p>PACB is deeply committed to preserving and promoting the languages and cultures of Assam's diverse communities, with particular attention to those historically marginalized and discriminated against.</p>
              <details className="pac-read-more"><summary><span className="pac-read-more-closed">Read more</span><span className="pac-read-more-open">Show less</span><Arrow /></summary><p>Through our network of educational and cultural institutions, we work to build communities that prioritize improving their socio-economic conditions while celebrating their unique cultural heritage.</p></details>
            </div>
          </div>

          <div className="pac-stats" aria-label="Prayas Adhyayan Chakra in numbers">
            <div><strong>03</strong><span>Schools</span></div>
            <div><strong>05</strong><span>Cultural programs</span></div>
            <div><strong>1996</strong><span>Founded</span></div>
            <div><strong>28<span>+</span></strong><span>Years of service</span></div>
          </div>

          <div className="pac-current-work">
            <div><p className="pac-kicker">Current initiatives</p><h3>Learning in many forms.</h3></div>
            <div>
              <ul>
                <li>Three schools affiliated to Assam Jatiya Bidyalay, Guwahati</li>
                <li>Five programs providing arts and cultural education</li>
                <li>A community library and an art gallery</li>
                <li>An in-house publication and a book rally promoting progressive literature</li>
              </ul>
              <p>Our efforts highlight regional writers and artists, fostering dialogue around progressive literature and cultural expression. By combining quality education with cultural and political consciousness, we empower communities to shape a more just and equitable future.</p>
            </div>
          </div>

          <div className="pac-journey">
            <div className="pac-journey-heading"><p className="pac-kicker">The work continues</p><h3>Our journey</h3></div>
            <div className="pac-timeline">
              <article><span>1996</span><h4>A study circle begins</h4><p>PACB began as a grassroots study circle serving rural areas around Bokakhat and addressing the educational needs of economically disadvantaged children.</p></article>
              <article><span>Early work</span><h4>Opening doors to learning</h4><p>Awareness campaigns encouraged students to pursue formal education, alongside textbook distribution for families unable to afford educational materials.</p></article>
              <article><span>2004</span><h4>A school takes root</h4><p>Bokakhat Jatiya Bidyalay was established, growing into a network of schools serving children across the region.</p></article>
              <article><span>Today</span><h4>Learning for every community</h4><p>Our institutions serve communities in remote and riverine areas through scientific, evidence-based practices that support holistic student development.</p></article>
            </div>
          </div>

          <div className="pac-flagship">
            <div className="pac-flagship-image">
              <Image src="/images/SCHOOLS/home.jpeg" alt="Bokakhat Jatiya Bidyalay campus" fill sizes="(max-width: 760px) 100vw, 48vw" />
              <span>Bokakhat Jatiya Bidyalay campus</span>
            </div>
            <div className="pac-flagship-copy">
              <p className="pac-kicker">Our flagship institution · Established 2004</p>
              <h3>Bokakhat Jatiya Bidyalay</h3>
              <p>Established near the Agaratoli range of Kaziranga National Park, Bokakhat Jatiya Bidyalay provides education from pre-primary through Class XII. Students can pursue Science, Humanities, and Commerce after matriculation.</p>
              <details className="pac-read-more"><summary><span className="pac-read-more-closed">Read about the school</span><span className="pac-read-more-open">Show less</span><Arrow /></summary><p>The school serves over 580 students with 32 teachers and includes a science laboratory, computer lab, residential facilities, and co-curricular learning in Sattriya dance, music, visual arts, and violin. Students have excelled in the National Children's Science Congress and other state and national competitions, with graduates entering institutions such as NLUJA, EFLU, IISER, Cotton University, and Guwahati Medical College.</p></details>
              <a className="pac-button pac-button-dark" href="/schools/bokakhat-jatiya-bidyalay">Visit school portal <Arrow /></a>
            </div>
          </div>

          <div className="pac-people">
            <article className="pac-person">
              <div className="pac-person-photo"><Image src="/images/staf/Soneswar_Narah.jpg" alt="Soneswar Narah, founder of Prayas Adhyayan Chakra" fill sizes="(max-width: 760px) 80vw, 300px" /></div>
              <div><p className="pac-kicker">Founder</p><h3>Soneswar Narah</h3><p>Soneswar Narah founded Prayas Adhyayan Chakra in Bokakhat in 1996. The organization continues to advance education and preserve local culture through its schools and community initiatives.</p></div>
            </article>
            <article className="pac-person">
              <div className="pac-person-photo"><Image src="/images/staf/Nijora_Borthakur.jpeg" alt="Nijora Borthakur, President of Prayas Adhyayan Chakra" fill sizes="(max-width: 760px) 80vw, 300px" /></div>
              <div><p className="pac-kicker">President</p><h3>Nijora Borthakur</h3><p>Nijora Borthakur serves as the President of Prayas Adhyayan Chakra, supporting the organization's work in education, culture, and community development.</p></div>
            </article>
          </div>
        </div>
      </section>

      <footer className="pac-footer">
        <div className="pac-container">
          <div className="pac-footer-main">
            <div><Brand light /><p>Fostering social justice through education and cultural preservation.</p></div>
            <div><strong>Explore</strong><a href="#news">News</a><a href="#schools">Schools</a><a href="#wings">Wings</a></div>
            <div><strong>Connect</strong><a href="#e-commerce">E-commerce</a><a href="#about-us">About us</a><a href="/login">Portal login</a></div>
          </div>
          <div className="pac-footer-bottom"><span>© {new Date().getFullYear()} Prayas Adhyayan Chakra (PACB)</span><span>Equality · Justice · Fraternity</span></div>
        </div>
      </footer>
    </main>
  );
}
