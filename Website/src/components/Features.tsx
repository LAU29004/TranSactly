"use client";
import { useRef, useEffect, useState } from "react";
import Image from "next/image";
import styles from "./styles/Features.module.css";

const features = [
  {
    title: "AI Transaction Intelligence",
    desc: "Explore six months of sample activity or enter your own income and expenses. Your account syncs across devices.",
    tag: "AI Engine",
    value: "95%+",
    change: "accuracy",
    positive: true,
  },
  {
    title: "Smart Financial Analytics",
    desc: "Visualize spending trends, category breakdowns, monthly performance, savings rate, and top merchants in real time.",
    tag: "Analytics",
    value: "24/7",
    change: "monitoring",
    positive: true,
  },
  {
    title: "AI Financial Assistant",
    desc: "Ask questions about your finances and receive personalized insights, spending summaries, and actionable recommendations.",
    tag: "Copilot",
    value: "< 2s",
    change: "response",
    positive: true,
  },
  {
    title: "Privacy & Security First",
    desc: "Protected with AES-256 encryption, secure authentication, and privacy-focused architecture for sensitive financial data.",
    tag: "Security",
    value: "AES-256",
    change: "encrypted",
    positive: true,
  },
];

type Feature = {
  title: string;
  desc: string;
  tag: string;
  value: string;
  change: string;
  positive: boolean;
};

function FeatureCard({ f, i }: { f: Feature; i: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [vis, setVis] = useState(false);

  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVis(true);
          obs.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={styles.featCard}
      style={{
        opacity: vis ? 1 : 0,
        transform: vis ? "translateY(0)" : "translateY(28px)",
        transition: `opacity 0.6s ease ${i * 100}ms, transform 0.6s ease ${i * 100}ms`,
      }}
    >
      {/* top row */}
      <div className={styles.featTop}>
        <div className={styles.featIconWrap}>{String(i + 1).padStart(2,"0")}</div>
        <div className={styles.featStat}>
          <p className={styles.featStatVal}>{f.value}</p>
          <p className={styles.featStatSub}>{f.change}</p>
        </div>
      </div>

      <h3 className={styles.featTitle}>{f.title}</h3>
      <p className={styles.featDesc}>{f.desc}</p>

      <div className={styles.featTag}>{f.tag}</div>

      {/* hover fill layer */}
      <div className={styles.featHoverFill} />
    </div>
  );
}

export default function Features() {
  return (
    <section id="features" className={styles.features}>
      <div className={styles.featInner}>

        {/* HEADER */}
        <div className={styles.featHeader}>
          <div className={styles.featEyebrow}>Features</div>
          <h2 className={styles.featHeadline}>
            Powered by{" "}
            <span className={styles.featHeadlineAccent}>Financial Intelligence</span>
          </h2>
          <p className={styles.featSub}>
            AI-powered transaction analysis, intelligent categorization,
            financial insights, and secure money management — all in one
            platform.
          </p>
          <div className={styles.study}><Image src="/coin-study.png" alt="" fill sizes="(max-width:920px) 90vw, 520px" quality={86} /></div>
        </div>

        {/* GRID */}
        <div className={styles.featGrid}>
          {features.map((f, i) => (
            <FeatureCard key={i} f={f} i={i} />
          ))}
        </div>

      </div>
    </section>
  );
}
