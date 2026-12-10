import Link from "next/link";

export const metadata = {
  title: "Yujin — Resume / CV",
  description: "Resume and practice profile for Yujin, an artist and designer based in London.",
};

export default function ResumePage() {
  return (
    <main className="document-page">
      <header className="document-bar">
        <Link href="/">YUJIN® / HOME</Link>
        <p>RESUME / CV</p>
        <nav aria-label="Resume navigation">
          <Link href="/portfolio">SELECTED WORKS</Link>
          <a href="mailto:jyu29012@gmail.com?subject=Yujin%20CV%20request">CONTACT / PDF ↗</a>
        </nav>
      </header>

      <div className="document-grid">
        <section className="document-title">
          <p>YUJIN / LONDON</p>
          <h1>ARTIST<br />DESIGNER<br />SPATIAL<br />PRACTITIONER</h1>
        </section>

        <section className="document-details" aria-label="Practice profile">
          <div>
            <p className="document-kicker">PROFILE / 01</p>
            <p>Practice across art, architecture, landscape, sound, objects and spatial systems.</p>
          </div>
          <div>
            <p className="document-kicker">BASE / 02</p>
            <p>London, United Kingdom</p>
          </div>
          <div>
            <p className="document-kicker">CONTACT / 03</p>
            <a href="mailto:jyu29012@gmail.com">jyu29012@gmail.com ↗</a>
          </div>
          <div>
            <p className="document-kicker">FULL CV / 04</p>
            <p>The full PDF is available by email while this page is being expanded.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
