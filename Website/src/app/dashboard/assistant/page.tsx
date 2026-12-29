"use client";

import {LedgerBar} from "@/components/Ledger";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "../Dashboard.module.css";
import Orbit from "@/components/Orbit";
import Sidebar from "../../../components/Sidebar";
import AIAssistantWidget from "../assistant/AIAssistantWidget";
import { auth } from "@/utils/auth";
import { useUser } from "../../../hooks/useUser";

// 1. Internal content component that uses browser search parameters safely
function AssistantContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPrompt = searchParams.get("prompt") ?? "";
  const { data: user } = useUser();

  return (
    <div className={styles["db-root"]}>
      <div className={styles["db-dot-field"]} />

      <Sidebar
        activeTab="assistant"
        onNavigate={(tab) => {
          if (tab === "assistant") return;
          router.push(`/dashboard?tab=${tab}`);
        }}
        onLogout={() => {
          auth.logout();
          window.location.replace("/login");
        }}
      />

      <main className={styles["db-main"]} data-scroll>
        <header className={styles.topbar}>
          <div className={styles.pageTitle}>
            <Orbit />
            <div><h1>AI Assistant</h1><p>Ask about spending, savings or remaining budgets</p></div>
          </div>
        </header>
        <LedgerBar/>
        <div className={styles.chat}>
          <AIAssistantWidget
            initialPrompt={initialPrompt}
            userName={user?.name ?? ""}
          />
        </div>
      </main>
    </div>
  );
}

// 2. Default export wrapper component adding the Next.js production boundary
export default function AIAssistantPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24, color: "var(--ivory)" }}>Loading assistant dashboard...</div>}>
      <AssistantContent />
    </Suspense>
  );
}
