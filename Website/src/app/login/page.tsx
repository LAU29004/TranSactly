"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import styles from "./login.module.css";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import { apiRoot } from "@/services/Api.client";
import axios from "axios";
import Orbit from "@/components/Orbit";
import Image from "next/image";

export default function LoginPage() {
  const [status, setStatus] = useState<"checking" | "ready" | "loading" | "error">("checking");

  useEffect(() => {
    try {
      if (localStorage.getItem("auth_token")) {
        window.location.replace("/dashboard");
        return;
      }
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    if (!credentialResponse.credential) {
      setStatus("error");
      return;
    }
    setStatus("loading");
    try {
      const response = await axios.post(
        apiRoot() + "/auth/google",
        {
          id_token: credentialResponse.credential,
        },
      );

      if (!response.data.access_token) {
        setStatus("error");
        return;
      }
      localStorage.setItem("refresh_token", response.data.refresh_token);
      localStorage.setItem("user_id", String(response.data.user_id));
      localStorage.setItem("user_name", response.data.name);
      localStorage.setItem("user_email", response.data.email);

      localStorage.setItem("auth_token", response.data.access_token);
      window.location.replace("/dashboard");
    } catch {
      setStatus("error");
    }
  };

  if (status === "checking" || status === "loading") {
    return (
      <main className={styles.loading} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        {status === "checking" ? "Checking your session…" : "Signing you in…"}
      </main>
    );
  }

  return (
    <>
      <div className={styles["login-root"]}>
        <Orbit />

        {/* ── LEFT PANEL ── */}
        <div className={styles["login-left"]}>
          <div className={styles["login-left-glow"]} />

          {/* Logo */}
          <Link href="/" className={styles["login-logo"]}>
            <div className={styles["login-logo-icon"]}>
              <Image
                src="/screenLogo.png"
                alt="Centfluence Logo"
                width={36}
                height={36}
                style={{ objectFit: "contain" }}
              />
            </div>
            <span className={styles["login-logo-name"]}>
              cent<span className={styles["login-logo-dot"]}>Fluence</span>
            </span>
          </Link>

          {/* Dashboard preview card */}
          <div style={{ position: "relative", width: "100%", maxWidth: 340 }}>
            <div className={styles["login-card"]}>
              <div className={styles["lc-header"]}>
                <div>
                  <p className={styles["lc-greeting-sub"]}>Good morning</p>
                  <p className={styles["lc-greeting-name"]}>Welcome back</p>
                </div>
                <div className={styles["lc-avatar"]}>AM</div>
              </div>
              <div className={styles["lc-balance-box"]}>
                <p className={styles["lc-balance-label"]}>Balance</p>
                <p className={styles["lc-balance-amount"]}>Rs 24,891.50</p>
                <p className={styles["lc-balance-change"]}>
                  ↑ +12.4% this month
                </p>
              </div>
              {/* Mini chart */}
              <svg viewBox="0 0 280 55" className={styles["lc-chart"]}>
                <defs>
                  <linearGradient id="lcg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F5A800" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#F5A800" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,40 C40,30 70,45 110,25 C140,10 170,38 210,18 C240,4 265,30 280,12"
                  fill="none"
                  stroke="#F5A800"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M0,40 C40,30 70,45 110,25 C140,10 170,38 210,18 C240,4 265,30 280,12 L280,55 L0,55Z"
                  fill="url(#lcg)"
                />
              </svg>
              {/* Transactions */}
              {[
                { n: "Groceries", a: "-Rs 42.00", pos: false },
                { n: "Salary", a: "+Rs 4,200", pos: true },
                { n: "Coffee", a: "-Rs 5.80", pos: false },
              ].map((t, i) => (
                <div key={i} className={styles["lc-tx"]}>
                  <div className={styles["lc-tx-left"]}>

                    <span className={styles["lc-tx-name"]}>{t.n}</span>
                  </div>
                  <span
                    className={
                      t.pos ? styles["lc-tx-pos"] : styles["lc-tx-neg"]
                    }
                  >
                    {t.a}
                  </span>
                </div>
              ))}
            </div>

            {/* Floating chip */}
            <div className={styles["lc-chip"]}>
              <span className={styles["lc-chip-pip"]} />
              <span className={styles["lc-chip-label"]}>Live sync active</span>
            </div>
          </div>

          <p className={styles["login-left-foot"]}>
            Join Us to track your expenses , income in AI-Optimized way.
          </p>
        </div>

        {/* ── RIGHT PANEL ── */}
        <div className={styles["login-right"]}>
          {/* Mobile logo */}
          <Link href="/" className={styles["login-mobile-logo"]}>
            <div
              className={styles["login-logo-icon"]}
              style={{
                background: "var(--navy)",
                boxShadow: "3px 3px 0 var(--ink)",
              }}
            >
              <Image
                src="/screenLogo.png"
                alt="Centfluence Logo"
                width={48}
                height={48}
                style={{ objectFit: "contain" }}
              />
            </div>
            <span className={styles["login-logo-name"]}>
              cent<span className={styles["login-logo-dot"]}>fluence</span>
            </span>
          </Link>

          <div className={styles["login-form-wrap"]}>
            <p className={styles["login-subhead"]}>
              <span className={styles["highlight-big"]}>Join Us</span>
              <br />
              and start managing money smarter today.
            </p>
            {status === "error" && (
              <p role="alert" className={styles.loginError}>
                Sign-in couldn’t be completed. Please try again.
              </p>
            )}
            <div className={styles["login-socials"]}>
              <GoogleLogin
                shape="pill"
                size="large"
                onSuccess={handleGoogleSuccess}
                onError={() => setStatus("error")}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
