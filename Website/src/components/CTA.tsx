"use client";
import { Fragment } from "react";
import { useState } from "react";
import DownloadDialog from "./DownloadDialog";
import Image from "next/image";
import styles from "./styles/CTA.module.css";

export default function CTA() {
  const [showQR, setShowQR] = useState(false);
  return (
    <section className={styles.ctaSection} id="cta">
      <div className={styles.ctaDotField} />

      <div className={styles.ctaWrap}>
        <div className={styles.ctaCard}>
          <Image src="/facade.png" className={styles.photo} alt="" fill sizes="(max-width: 1300px) 92vw, 1200px" quality={86} />
          <div className={styles.ctaContent}>
            {/* Badge */}
            <div className={styles.ctaBadge}>
              <span className={styles.ctaBadgePip} />
              Get Started Today
            </div>

            {/* Heading */}
            <h2 className={styles.ctaHeading}>
              Start managing your money{" "}
              <span className={styles.ctaHeadingAccent}>the smart way</span>
            </h2>

            {/* Sub */}
            <p className={styles.ctaSub}>
              Explore a demo account or track your own expenses and budgets on mobile and web.
            </p>

            <button type="button" onClick={() => setShowQR(true)} className="action primary">Scan to Download APK</button>
            {showQR && <DownloadDialog onClose={() => setShowQR(false)} />}
            {/* Trust badges */}
            <div className={styles.ctaTrust}>
              {[
                "AI-Powered Insights",
                "Real-Time Analytics",
                "Smart Categorization",
                "Financial Intelligence",
              ].map((b, i, arr) => (
                <Fragment key={b}>
                  <span>{b}</span>
                  {i < arr.length - 1 && (
                    <div className={styles.ctaTrustRule} />
                  )}
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
