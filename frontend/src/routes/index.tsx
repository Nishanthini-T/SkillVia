import { createFileRoute, Link } from "@tanstack/react-router";
import { processSteps } from "@/data/skillvia-data";
import {
  ActionLink,
  Benefit,
  BrandMark,
  Navbar,
  PeerNetwork,
  ProcessCard,
  SkillNetwork,
} from "../components/skillvia";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SkillVia — Learn, Share & Grow Together" },
      {
        name: "description",
        content:
          "Connect with peers to learn new skills, share what you know, and grow together on SkillVia.",
      },
      { property: "og:title", content: "SkillVia — Learn, Share & Grow Together" },
      {
        property: "og:description",
        content:
          "A futuristic peer-to-peer community where people connect to teach and learn skills.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main id="top" className="site-frame overflow-hidden">
      <Navbar />

      <section className="hero-section page-shell">
        <div className="hero-copy animate-rise">
          <div className="eyebrow">
            <span /> Peer-powered learning
          </div>
          <h1>
            Learn. <span className="text-gradient-cyan">Share.</span>{" "}
            <span className="text-gradient-pink">Grow.</span>
          </h1>
          <h2>Connect with peers, learn new skills, and share what you know.</h2>
          <p>
            SkillVia helps people discover peers who can teach the skills they want to learn while
            giving them a place to share the skills they already know.
          </p>
          <div className="hero-actions">
            <ActionLink arrow>Get Started</ActionLink>
            <ActionLink variant="secondary" href="/login">
              Login
            </ActionLink>
          </div>
          <div className="benefits" aria-label="SkillVia benefits">
            <Benefit>Learn from peers</Benefit>
            <Benefit>Share your skills</Benefit>
            <Benefit>Grow together</Benefit>
          </div>
        </div>
        <div className="animate-rise-late">
          <PeerNetwork />
        </div>
      </section>

      <section className="section-band" id="how-it-works">
        <div className="page-shell">
          <div className="section-heading">
            <span className="section-kicker">A shared path forward</span>
            <h2>How SkillVia Works</h2>
            <p>A simple way to learn, teach and grow with your community.</p>
          </div>
          <div className="process-grid">
            {processSteps.map((step) => (
              <ProcessCard {...step} key={step.number} />
            ))}
          </div>
        </div>
      </section>

      <section className="skills-section page-shell">
        <div className="section-heading">
          <span className="section-kicker">Knowledge moves through people</span>
          <h2>Teach What You Know</h2>
          <p>Share your skills. Help others grow. Be part of a community that learns together.</p>
        </div>
        <SkillNetwork />
      </section>

      <section className="page-shell" id="join">
        <div className="final-cta">
          <span className="cta-orbit cta-orbit-one" aria-hidden="true" />
          <span className="cta-orbit cta-orbit-two" aria-hidden="true" />
          <div className="cta-icon">
            <UsersRoundIcon />
          </div>
          <h2>Ready to learn something new or share what you know?</h2>
          <p>
            Join SkillVia and be part of a community where people learn, teach and grow together.
          </p>
          <ActionLink href="/register" arrow>
            Join SkillVia
          </ActionLink>
        </div>
      </section>

      <footer className="site-footer">
        <div className="page-shell footer-inner">
          <div>
            <BrandMark compact />
            <p>A peer-to-peer community for sharing skills and growing together.</p>
          </div>
          <div className="footer-actions">
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

function UsersRoundIcon() {
  return <span aria-hidden="true">SV</span>;
}
