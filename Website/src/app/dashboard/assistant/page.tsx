"use client";

import {LedgerBar} from "@/components/Ledger";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "../Dashboard.module.css";
import chat from "./Chat.module.css";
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

      <main className={styles["db-main"]+" "+chat.main} data-scroll>
        <LedgerBar/>
        <div className={chat.shell}>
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
    <Suspense fallback={null}>
      <AssistantContent />
    </Suspense>
  );
}
