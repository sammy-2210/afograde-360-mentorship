import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND_CONFIG } from "@/config/programme";
import { Footer } from "@/components/layout/Footer";
import { Badge } from "@/components/ui/Badge";
import { FloatingWhatsAppButton } from "@/components/ui/FloatingWhatsAppButton";
import styles from "@/app/privacy/PrivacyPage.module.css";
import lookup from "@/components/lookup/Lookup.module.css";

interface SubPageShellProps {
  badge: string;
  title: string;
  lead: string;
  children: ReactNode;
  /** Wider content column, for tables and two-column forms. */
  wide?: boolean;
}

/** Header + green banner + footer, shared by the small public pages. */
export function SubPageShell({ badge, title, lead, children, wide }: SubPageShellProps) {
  return (
    <>
      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <Link href="/" className={styles.backLink}>
            <span className={styles.logoFrame}>
              <img
                src={BRAND_CONFIG.logoSrc}
                alt={BRAND_CONFIG.logoAlt}
                width={44}
                height={44}
                decoding="async"
                className={styles.logoImg}
              />
            </span>
            <span>&larr; Back to {BRAND_CONFIG.programmeName}</span>
          </Link>
        </div>
      </header>
      <section className={styles.heroBanner}>
        <div className={`container ${styles.heroInner}`}>
          <Badge variant="inverse">{badge}</Badge>
          <h1 className="type-section-heading">{title}</h1>
          <p className={`type-body-large ${styles.heroLead}`}>{lead}</p>
        </div>
      </section>
      <main id="main-content" className={lookup.main}>
        <div className={`container ${lookup.inner} ${wide ? lookup.innerWide : ""}`}>{children}</div>
      </main>
      <Footer isSubpage />
      <FloatingWhatsAppButton />
    </>
  );
}
