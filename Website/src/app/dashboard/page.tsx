"use client";
import { LedgerBar } from "@/components/Ledger";
import { useState, useMemo, useRef, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { auth } from "@/utils/auth";
import QRCode from "react-qr-code";
import Image from "next/image";
// ─── Services / Hooks ────────────────────────────────────────────────────────
import {
  useDashboard,
  useTransactions,
  useAnalytics,
  useMerchantIntelligence,
  useAIClassification,
} from "../../hooks/useServices";
import {
  LoadingState,
  ErrorState,
  LoadingDots,
} from "../../components/LoadingState";

// ─── Types ───────────────────────────────────────────────────────────────────
import {
  Period,
  Goal,
  InsightType,
  AIInsight,
  Transaction,
} from "../../types/Api.types";

// ─── Sub-components (API-driven versions) ────────────────────────────────────
import AIAssistantTrigger from "./assistant/AIAssistantTrigger";
import Orbit from "@/components/Orbit";
import Sidebar, { type Tab } from "../../components/Sidebar";
import OverviewTab from "../dashboard/tabs/OverviewTab";
import TransactionsTab from "./tabs/TransactionsTab";
import SubscriptionsTab from "./SubscriptionsTab";
import AnalyticsTab from "./tabs/AnalyticsTab";
import styles from "./Dashboard.module.css";
import BudgetsTab from "./tabs/BudgetsTab";

// ─── STATIC LOOKUP TABLES (non-data — styling only) ──────────────────────────
const PERIOD_LABELS: Record<Period, string> = {
  month: "This Month",
  "6months": "6 Months",
  "1year": "1 Year",
};

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const fmtMoney = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 0 });

// ─── PERIOD CHIPS ─────────────────────────────────────────────────────────────

function PeriodChips({
  activePeriod,
  onChange,
}: {
  activePeriod: Period;
  onChange: (p: Period) => void;
}) {
  const periods: Period[] = ["month", "6months", "1year"];
  return (
    <div className={styles.periods} role="group" aria-label="Reporting period">
      {periods.map((p) => {
        const active = activePeriod === p;
        return (
          <button
            key={p} aria-pressed={active}
            onClick={() => onChange(p)}
          >
            {PERIOD_LABELS[p]}
          </button>
        );
      })}
    </div>
  );
}

// ─── INSIGHT COMPONENTS ──────────────────────────────────────────────────────

const INSIGHT_ACcent: Record<
  InsightType,
  { fg: string; bg: string; border: string }
> = {
  spending: {
    fg: "var(--champagne)",
    bg: "rgba(212,175,55,0.12)",
    border: "rgba(212,175,55,0.28)",
  },
  subscription: {
    fg: "var(--champagne)",
    bg: "rgba(255,209,102,0.10)",
    border: "rgba(255,209,102,0.25)",
  },
  savings: {
    fg: "var(--income-text,#087457)",
    bg: "rgba(110,231,160,0.10)",
    border: "rgba(110,231,160,0.25)",
  },
  anomaly: {
    fg: "var(--expense-text)",
    bg: "rgba(248,113,113,0.10)",
    border: "rgba(248,113,113,0.25)",
  },
};

function ConfidenceBadge({ score, color }: { score: number; color: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 5,
        fontSize: 10.5,
        fontFamily: "'Outfit',sans-serif",
        fontWeight: 700,
        color,
        background: "rgba(255,252,240,0.04)",
        border: `1px solid ${color}`,
        borderRadius: 20,
        padding: "3px 9px",
        whiteSpace: "nowrap",
        opacity: 0.9,
      }}
    >
      <svg
        width="9"
        height="9"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M2 8.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {score}% confidence
    </div>
  );
}

function AIInsightCard({ insight }: { insight: AIInsight }) {
  const accent = INSIGHT_ACcent[insight.type];
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        background: "rgba(212,175,55,0.03)",
        border: `1.5px solid ${accent.border}`,
        borderRadius: 12,
        padding: "14px 16px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>

          <div
            style={{
              fontFamily: "'Syne',sans-serif",
              fontSize: 13,
              fontWeight: 800,
              color: "var(--ivory)",
              letterSpacing: "-0.01em",
            }}
          >
            {insight.title}
          </div>
        </div>
        <ConfidenceBadge score={insight.confidence} color={accent.fg} />
      </div>
      <div
        style={{
          fontSize: 12,
          lineHeight: 1.6,
          color: "var(--subtle)",
          marginTop: 8,
        }}
      >
        {insight.description}
      </div>
    </div>
  );
}

// ─── GOALS TAB ───────────────────────────────────────────────────────────────

const modalLabelStyle: React.CSSProperties = {
  fontSize: 9.5,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: "var(--subtle)",
  fontWeight: 700,
  display: "block",
  marginBottom: 7,
};
const modalInputStyle: React.CSSProperties = {
  width: "100%",
  background: "rgba(212,175,55,0.06)",
  border: "1px solid #1E293B",
  borderRadius: 9,
  color: "var(--ivory)",
  fontSize: 13,
  fontFamily: "'Outfit',sans-serif",
  padding: "10px 13px",
  outline: "none",
  boxSizing: "border-box",
};

function GoalCard({
  goal,
  onDelete,
  onEdit,
}: {
  goal: Goal;
  onDelete: (id: string) => void;
  onEdit: (goal: Goal) => void;
}) {
  const pct = Math.min(100, Math.round((goal.current / goal.target) * 100));
  const remaining = Math.max(0, goal.target - goal.current);
  const complete = pct >= 100;
  return (
    <div
      className={styles["stat-card"]}
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
    >
      <div
        style={{
          position: "absolute",
          top: 14,
          right: 14,
          display: "flex",
          gap: 6,
        }}
      >
        <button
          onClick={() => onEdit(goal)}
          title="Edit goal"
          style={{
            width: 26,
            height: 26,
            borderRadius: 7,
            cursor: "pointer",
            background: "rgba(212,175,55,0.08)",
            border: "1.5px solid rgba(212,175,55,0.2)",
            color: "var(--subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M11.5 2.5a1.41 1.41 0 012 2L5 13H2v-3L11.5 2.5z" />
          </svg>
        </button>
        <button
          onClick={() => onDelete(goal.id)}
          title="Delete goal"
          style={{
            width: 26,
            height: 26,
            borderRadius: 7,
            cursor: "pointer",
            background: "rgba(255,80,80,0.07)",
            border: "1.5px solid rgba(255,80,80,0.2)",
            color: "var(--expense-text)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M2 4h12M5 4V2h6v2M6 7v5M10 7v5M3 4l1 9a1 1 0 001 1h6a1 1 0 001-1l1-9" />
          </svg>
        </button>
      </div>
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 4,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: "rgba(212,175,55,0.1)",
              border: "1.5px solid rgba(212,175,55,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              flexShrink: 0,
            }}
          >
            {goal.title.charAt(0)}
          </div>
          <div
            style={{
              fontFamily: "'Syne',sans-serif",
              fontSize: 16,
              fontWeight: 800,
              color: "var(--ivory)",
              letterSpacing: "-0.02em",
              paddingRight: 64,
            }}
          >
            {goal.title}
          </div>
        </div>
        <div
          style={{
            fontSize: 11,
            color: "var(--subtle)",
            paddingLeft: 40,
          }}
        >
          {goal.deadline}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 10,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 9.5,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "var(--subtle)",
              fontWeight: 700,
              marginBottom: 6,
            }}
          >
            Current
          </div>
          <div
            style={{
              fontFamily: "'Syne',sans-serif",
              fontSize: 22,
              fontWeight: 800,
              color: complete ? "var(--champagne)" : "var(--ivory)",
              letterSpacing: "-0.03em",
            }}
          >
            ${fmtMoney(goal.current)}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontSize: 9.5,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "var(--subtle)",
              fontWeight: 700,
              marginBottom: 6,
            }}
          >
            Target
          </div>
          <div
            style={{
              fontFamily: "'Syne',sans-serif",
              fontSize: 15,
              fontWeight: 700,
              color: "var(--subtle)",
              letterSpacing: "-0.02em",
            }}
          >
            ${fmtMoney(goal.target)}
          </div>
        </div>
      </div>
      <div>
        <div
          style={{
            height: 12,
            borderRadius: 7,
            background: "rgba(212,175,55,0.08)",
            border: "1px solid rgba(212,175,55,0.15)",
            overflow: "hidden",
            position: "relative",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${pct}%`,
              borderRadius: 6,
              background: complete
                ? "linear-gradient(to right, #4CAF7D, var(--income-text,#087457))"
                : "linear-gradient(to right, #E09700, #D4AF37)",
              transition: "width 0.4s ease",
            }}
          />
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 9,
          }}
        >
          <span
            style={{
              fontFamily: "'Syne',sans-serif",
              fontSize: 13,
              fontWeight: 800,
              color: complete ? "var(--income-text,#087457)" : "var(--champagne)",
              letterSpacing: "-0.01em",
            }}
          >
            {pct}% complete
          </span>
          <span style={{ fontSize: 11, color: "var(--subtle)" }}>
            {complete ? "Goal reached" : `$${fmtMoney(remaining)} to go`}
          </span>
        </div>
      </div>
      {goal.note && (
        <div
          style={{
            fontSize: 11.5,
            lineHeight: 1.6,
            color: "var(--subtle)",
            paddingTop: 12,
            borderTop: "1px solid rgba(212,175,55,0.08)",
          }}
        >
          {goal.note}
        </div>
      )}
    </div>
  );
}

const ICON_OPTIONS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function GoalFormModal({
  initial,
  onClose,
  onSave,
  title: modalTitle,
}: {
  initial?: Goal;
  onClose: () => void;
  onSave: (g: Omit<Goal, "id"> & { id?: string }) => void;
  title: string;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? "G");
  const [target, setTarget] = useState(String(initial?.target ?? ""));
  const [current, setCurrent] = useState(String(initial?.current ?? ""));
  const [deadline, setDeadline] = useState(initial?.deadline ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const overlayRef = useRef<HTMLDivElement>(null);
  const canSave = title.trim() && target;
  const handleSave = () => {
    if (!canSave) return;
    onSave({
      ...(initial ? { id: initial.id } : {}),
      title: title.trim(),
      icon,
      target: parseFloat(target),
      current: parseFloat(current) || 0,
      deadline: deadline.trim() || "No deadline set",
      note: note.trim(),
    });
    onClose();
  };
  const t = parseFloat(target) || 0,
    c = parseFloat(current) || 0;
  const pct = t > 0 ? Math.min(100, Math.round((c / t) * 100)) : 0;
  return (
    <div
      ref={overlayRef}
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999,
        background: "rgba(14,9,32,0.72)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          background: "var(--bg-card)",
          border: "2px solid rgba(212,175,55,0.3)",
          borderRadius: 18,
          padding: "28px 30px",
          width: 480,
          boxShadow: "0 24px 64px #152d4e26",
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              fontFamily: "'Syne',sans-serif",
              fontSize: 18,
              fontWeight: 800,
              color: "var(--ivory)",
              letterSpacing: "-0.03em",
            }}
          >
            {modalTitle}
          </div>
          <button
            onClick={onClose}
            style={{
              background: "rgba(212,175,55,0.08)",
              border: "1.5px solid rgba(212,175,55,0.2)",
              borderRadius: 8,
              width: 30,
              height: 30,
              cursor: "pointer",
              color: "var(--subtle)",
              fontSize: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ×
          </button>
        </div>
        <div>
          <label style={modalLabelStyle}>Choose initial</label>
          <div
            style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}
          >
            {ICON_OPTIONS.map((ic) => (
              <button
                key={ic}
                onClick={() => setIcon(ic)}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 9,
                  fontSize: 18,
                  cursor: "pointer",
                  border:
                    icon === ic
                      ? "2px solid #D4AF37"
                      : "1.5px solid rgba(212,175,55,0.18)",
                  background:
                    icon === ic
                      ? "rgba(212,175,55,0.18)"
                      : "rgba(212,175,55,0.06)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {ic}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label style={modalLabelStyle}>Goal Title *</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. New Laptop, Vacation Fund…"
            style={modalInputStyle}
          />
        </div>
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}
        >
          <div>
            <label style={modalLabelStyle}>Target Amount ($) *</label>
            <input
              type="number"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="5000"
              style={modalInputStyle}
            />
          </div>
          <div>
            <label style={modalLabelStyle}>Amount Saved ($)</label>
            <input
              type="number"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              placeholder="0"
              style={modalInputStyle}
            />
          </div>
        </div>
        <div>
          <label style={modalLabelStyle}>Deadline / Label</label>
          <input
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            placeholder="e.g. Target: Jun 2025"
            style={modalInputStyle}
          />
        </div>
        <div>
          <label style={modalLabelStyle}>Note (optional)</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What's this goal for?"
            rows={2}
            style={{ ...modalInputStyle, resize: "none", lineHeight: 1.5 }}
          />
        </div>
        <div
          style={{
            background: "rgba(212,175,55,0.04)",
            border: "1px solid rgba(212,175,55,0.12)",
            borderRadius: 10,
            padding: "12px 14px",
          }}
        >
          <div
            style={{
              fontSize: 9.5,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "var(--subtle)",
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            Progress Preview
          </div>
          <div
            style={{
              height: 8,
              borderRadius: 5,
              background: "rgba(212,175,55,0.08)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${pct}%`,
                borderRadius: 5,
                background:
                  pct >= 100
                    ? "linear-gradient(to right,#4CAF7D,var(--income-text,#087457))"
                    : "linear-gradient(to right,#E09700,#D4AF37)",
                transition: "width 0.3s ease",
              }}
            />
          </div>
          <div
            style={{ fontSize: 11, color: "var(--subtle)", marginTop: 6 }}
          >
            {pct}% complete · ${fmtMoney(Math.max(0, t - c))} remaining
          </div>
        </div>
        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "flex-end",
            paddingTop: 4,
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: "10px 20px",
              borderRadius: 9,
              cursor: "pointer",
              fontFamily: "'Outfit',sans-serif",
              fontSize: 13,
              fontWeight: 600,
              background: "rgba(212,175,55,0.07)",
              border: "1.5px solid rgba(212,175,55,0.2)",
              color: "var(--subtle)",
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave}
            style={{
              padding: "10px 22px",
              borderRadius: 9,
              cursor: canSave ? "pointer" : "not-allowed",
              fontFamily: "'Outfit',sans-serif",
              fontSize: 13,
              fontWeight: 700,
              background: canSave ? "#D4AF37" : "rgba(212,175,55,0.2)",
              border: "1px solid var(--line)",
              color: canSave ? "#111724" : "var(--subtle)",
              boxShadow: canSave ? "0 4px 12px #152d4e16" : "none",
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── LOGGED OUT SCREEN ────────────────────────────────────────────────────────

function LoggedOut({ onBack }: { onBack: () => void }) {
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#D4AF37",
        gap: 16,
      }}
    >
      <div
        style={{
          fontFamily: "'Syne',sans-serif",
          fontSize: 22,
          fontWeight: 800,
          color: "#111724",
          letterSpacing: "-0.03em",
        }}
      >
        You've been logged out
      </div>
      <div style={{ fontSize: 13, color: "rgba(14,9,32,0.55)" }}>
        See you next time, Alex.
      </div>
      <button
        onClick={onBack}
        style={{
          marginTop: 8,
          background: "var(--bg-card)",
          color: "var(--champagne)",
          fontFamily: "'Outfit',sans-serif",
          fontSize: 13,
          fontWeight: 700,
          padding: "10px 24px",
          borderRadius: 8,
          border: "1px solid var(--line)",
          cursor: "pointer",
          boxShadow: "0 4px 12px #152d4e16",
        }}
      >
        ← Back to login
      </button>
    </div>
  );
}

// ─── MAIN DASHBOARD包装器 ───────────────────────────────────────────────────────

export default function DashboardPageWrapper() {
  return (
    <Suspense fallback={null}>
      <DashboardPage />
    </Suspense>
  );
}

const headings: Record<Tab, [string,string]> = {
  overview: ["Welcome Back","Your AI Financial Copilot"],
  transactions: ["Transactions","All your recent financial activity"],
  analytics: ["Analytics","Trends, patterns, and deeper financial insights"],
  budgets: ["Budgets","Set spending limits and track them by category"],
  subscriptions: ["Subscriptions","Track recurring payments and renewal schedules"],
  assistant: ["AI Assistant","Your full conversation history with stored context"]
}

function DashboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const tabParam = searchParams.get("tab") as Tab | null;
  const validTabs: Tab[] = [
    "overview",
    "transactions",
    "analytics",
    "subscriptions",
    "budgets",
  ];
  
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [firstName,setFirstName]=useState("")
  useEffect(()=>{setFirstName(localStorage.getItem("user_name")?.trim().split(/\s+/)[0] || "")},[])
  const mainPanel = useRef<HTMLElement>(null);
  useEffect(()=>{mainPanel.current?.scrollTo({top:0})},[activeTab])
  const [showBalance, setShowBalance] = useState(true);
  const [loggedOut, setLoggedOut] = useState(false);
  const [activePeriod, setActivePeriod] = useState<Period>("month");
  
  // ── API calls ───────────────────────────────────────────────────────────────
  const dashboard = useDashboard(activePeriod); // overview tab
  const transactions = useTransactions(); // transactions tab
  const analytics = useAnalytics(activePeriod); // analytics tab
  const merchantIntelligence = useMerchantIntelligence(activePeriod);
  const aiClassification = useAIClassification(activePeriod);
  
  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam) && tabParam !== activeTab)
      setActiveTab(tabParam);
  }, [tabParam]);

  const handleNavigate = (tab: Tab) => {
    if (tab === "assistant") {
      router.push("/dashboard/assistant");
      return;
    }
    setActiveTab(tab);
    router.push(`/dashboard?tab=${tab}`, { scroll: false });
  };

  if (loggedOut) {
    return (
      <div style={{ display: "flex", height: "100vh", background: "#D4AF37" }}>
        <LoggedOut onBack={() => setLoggedOut(false)} />
      </div>
    );
  }

  return (
    <div className={styles["db-root"]}>
      <div className={styles["db-dot-field"]} />
      <Sidebar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onLogout={() => {
          auth.logout();
          window.location.replace("/");
        }}
      />

      <main ref={mainPanel} data-scroll className={styles["db-main"]}>
        <header className={styles.topbar}>
          <div className={styles.pageTitle}>
            <Orbit pose={validTabs.indexOf(activeTab)} />
            <div>
              <h1 key={activeTab}>{headings[activeTab][0]}{activeTab==="overview" && firstName ? ", "+firstName : ""}</h1>
              <p>{headings[activeTab][1]}</p>
            </div>
          </div>
          <div className={styles.tools}>
            {(activeTab === "overview" || activeTab === "analytics") && (
              <>
                <AIAssistantTrigger />

                <PeriodChips
                  activePeriod={activePeriod}
                  onChange={setActivePeriod}
                />

                <button
                  className={styles["btn-secondary"]}
                  onClick={() => setShowBalance(!showBalance)}
                >
                  {showBalance ? "Hide balance" : "Show balance"}
                </button>
              </>
            )}
          </div>
        </header>
        <LedgerBar budgets={activeTab==="budgets"}/>
        <div className={styles.tabContent} key={activeTab}>

        {/* ════════ OVERVIEW ════════ */}
        {activeTab === "overview" && (
          <OverviewTab
            dashboard={dashboard}
            activePeriod={activePeriod}
            showBalance={showBalance}
            onViewAllTransactions={() => handleNavigate("transactions")}
          />
        )}

        {/* ════════ TRANSACTIONS ════════ */}
        {activeTab === "transactions" && (
          <TransactionsTab transactions={transactions} />
        )}
        
        {/* ════════ ANALYTICS ════════ */}
        {activeTab === "analytics" && (
          <AnalyticsTab
            analytics={analytics}
            merchantIntelligence={merchantIntelligence}
            aiClassification={aiClassification}
            showBalance={showBalance}
          />
        )}
        
        {/* ════════ SUBSCRIPTIONS ════════ */}
        {activeTab === "subscriptions" && <SubscriptionsTab />}

        {/* ════════ BUDGETS ════════ */}
{activeTab === "budgets" && <BudgetsTab />}
        </div>
      </main>

    </div>
  );
}
