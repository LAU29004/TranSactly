"use client";
import { useState } from "react";
import Link from "next/link";
import DownloadDialog from "./DownloadDialog";
import styles from "./styles/Hero.module.css";

import ProductFilm from "./ProductFilm";

export default function Hero() {
  const [showQR, setShowQR] = useState(false); // State for modal visibility

  return (
    <>
      <ProductFilm>
        {/* HERO */}
        <section className={styles.hero}>
          {/* ── LEFT ── */}
          <div className={styles.heroLeft}>
            <div className={styles.badge}>
              <span className={styles.badgePip} />
              Version 1.0 — Now Live
            </div>

            <h1 className={styles.headline}>
              Understand
              <br />
              Your Finances.
              <br />
              <span className={styles.hlAccent}>Automatically.</span>
            </h1>

            <p className={styles.subtext}>
              centfluence turns your transactions into real-time financial
              intelligence, AI insights, smart categorization, and spending
              forecast.
            </p>

            <div className={styles.ctaRow}>
              <button type="button" className="action primary" onClick={() => setShowQR(true)}>Download for Android</button>
              <Link className="action" href="/login">Login</Link>
              <a className="action" href="https://drive.google.com/file/d/1FsbMqtaUgaHRyhQf4GXgGETUT0OEIRNV/view?usp=drive_link" target="_blank" rel="noopener noreferrer">Watch Live Demo</a>
            </div>

            <div className={styles.stats}>
              <div>
                <div className={styles.statVal}>AI</div>
                <div className={styles.statLbl}>Financial Assistant</div>
              </div>
              <div className={styles.statRule} />
              <div>
                <div className={styles.statVal}>Smart</div>
                <div className={styles.statLbl}>Transaction Categorization</div>
              </div>
              <div className={styles.statRule} />
              <div>
                <div className={styles.statVal}>Live</div>
                <div className={styles.statLbl}>Analytics Dashboard</div>
              </div>
            </div>
          </div>
        </section>
      </ProductFilm>
      {showQR && <DownloadDialog onClose={() => setShowQR(false)} />}
    </>
  );
}
