"use client";
import { useCallback, useState, useRef, useEffect } from "react";
import styles from "./Chat.module.css";
import { aiService } from "@/services/aiService";
import { chatHistoryService } from "@/services/chatHistoryService";
import AssistantReply from "./AssistantReply";

interface ChatMessage {
  source?: string;
  matchCount?: number;
  filters?: unknown;
  goal?: {kind:string; months:number};
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}
interface HistoryMessage {
  insight?: Pick<ChatMessage, "source" | "matchCount" | "filters" | "goal"> | null;
  id: number;
  thread_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

function formatTime(d: Date) {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

interface AIAssistantWidgetProps {
  initialPrompt?: string;
  userName: string;
}

export default function AIAssistantWidget({
  initialPrompt = "",
  userName,
}: AIAssistantWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState(initialPrompt);
  const [isThinking, setIsThinking] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const editor = useRef<HTMLTextAreaElement>(null);
  const [ready, setReady] = useState(false);
  const autoScroll = useRef(true);
  const [copied,setCopied] = useState("");
  async function copy(msg:ChatMessage) {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopied(msg.id);
      setTimeout(()=>setCopied(""),1600);
    } catch {
      setError("Copy unavailable. Select the reply to copy it.");
    }
  }

  const [threads, setThreads] = useState<Map<string,ChatMessage[]>>(new Map());
  const [error,setError] = useState("");
  const active = useRef<string | null>(initialPrompt ? "" : null);
  const sequence = useRef(0);
  const busy = useRef(false);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const {messages: rows} = await chatHistoryService.getHistory();
      if (request !== sequence.current) return;
      const groups = new Map<string, ChatMessage[]>();
      for (const row of rows as HistoryMessage[]) {
        const id = row.thread_id || "legacy";
        const group = groups.get(id) || [];
        group.push({id:String(row.id), role:row.role, text:row.content,
          source:row.insight?.source, matchCount:row.insight?.matchCount, filters:row.insight?.filters, goal:row.insight?.goal,
          timestamp:formatTime(new Date(row.created_at))});
        groups.delete(id);
        groups.set(id, group);
      }
      setThreads(groups);
      active.current ??= Array.from(groups.keys()).pop() || "";
      const saved = groups.get(active.current) || [];
      setMessages(prev => prev.length === saved.length && prev.every((m,i)=>m.id===saved[i].id) ? prev : saved);
      setError("");
    } catch {
      if (request === sequence.current) setError("Couldn’t load saved chats.");
    } finally {
      if (request === sequence.current) setReady(true);
    }
  }, []);
  useEffect(() => {
    const reload = () => { if (!busy.current) void refresh() };
    reload();
    window.addEventListener("focus",reload);
    return () => { sequence.current++; window.removeEventListener("focus",reload) };
  }, [refresh]);
  useEffect(() => {
    const node = scrollRef.current;
    if (node && autoScroll.current) node.scrollTop = node.scrollHeight;
  }, [messages,isThinking]);

  const handleAsk = async (textToSend?: string) => {
    const targetText = textToSend || input;
    const trimmed = targetText.trim();
    if (!trimmed || busy.current) return;

    autoScroll.current = true;
    setReady(true);
    busy.current = true;
    sequence.current++;
    setHistoryOpen(false);
    if (active.current === "legacy") {
      setMessages([]);
      active.current = "";
    }
    active.current ||= crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c =>
      (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> (+c / 4)).toString(16));
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: formatTime(new Date()),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsThinking(true);

    try {
      const response = await aiService.ask(trimmed, active.current);
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: response.text,
        source: response.source, matchCount: response.matchCount, filters: response.filters, goal: response.goal,
        timestamp: formatTime(new Date()),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      void refresh();
    } catch {
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: "Unable to get response from AI Assistant.",
        timestamp: formatTime(new Date()),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      busy.current = false;
      setIsThinking(false);
    }
  };

  function select(id: string) {
    autoScroll.current = true;
    setReady(true);
    active.current = id;
    editor.current?.focus();
    setMessages(threads.get(id) || []);
    setInput("");
    setHistoryOpen(false);
  }

  useEffect(() => {
    const el = editor.current;
    if (el) { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; }
  }, [input]);

  const planButton = <button type="button" onClick={()=>{
    setInput("How can I save \u20b910,000 next month?");
    requestAnimationFrame(()=>{
      const field = editor.current;
      if (!field) return;
      const start = field.value.indexOf("10,000");
      field.focus();
      if (start >= 0) field.setSelectionRange(start, start+6);
    });
  }}>Plan a savings goal</button>;
  const empty = !messages.length;
  const name = userName.trim().split(/\s+/)[0];
  return (
    <section className={styles.room} aria-label="Financial assistant">
      <header className={styles.toolbar}>
        <h1>Assistant</h1>
        <button disabled={isThinking} aria-expanded={historyOpen} onClick={()=>{
          if (!historyOpen) void refresh();
          setHistoryOpen(!historyOpen);
        }}>History</button>
        <button disabled={isThinking} onClick={()=>select("")}>New chat</button>
      </header>
      {historyOpen && <nav className={styles.history} aria-label="Saved chats" onKeyDown={e=>{if(e.key==="Escape") setHistoryOpen(false)}}>
        {Array.from(threads).reverse().map(([id,thread])=>
          <button key={id} aria-pressed={id===active.current} onClick={()=>select(id)}>
            {id==="legacy" ? "Earlier chats" : thread[0].text}
          </button>)}
        {!threads.size && ready && <p>No saved chats yet</p>}
      </nav>}
      {error && <p role="status">{error} <button disabled={isThinking} onClick={refresh}>Retry</button></p>}
      <div className={styles.feed} ref={scrollRef} role="log" aria-label="Conversation"
        onScroll={e=>{const n=e.currentTarget; autoScroll.current=n.scrollHeight-n.scrollTop-n.clientHeight<80}}>
        {empty && ready && <div className={styles.intro}>
          <h2>What would you like to explore{name ? ", "+name : ""}?</h2>
          <div>{planButton}{["Where did I spend most this month?", "Show recent transactions", "How much did I save?", "Daily budget remaining"].map(q=>
            <button key={q} onClick={()=>handleAsk(q)}>{q}</button>)}</div>
        </div>}
        {messages.map((msg,i)=>msg.role==="user" ?
          <div key={msg.id} className={styles.question} title={msg.timestamp}>{msg.text}</div> :
          <article key={msg.id} className={styles.answer}>
            <AssistantReply text={msg.text} question={messages[i-1]?.text}/>
            <footer>
              <span>{msg.source || "Assistant"}{msg.matchCount!=null ? " ("+msg.matchCount+")" : ""} &middot; {msg.timestamp}</span>
              <button onClick={()=>copy(msg)}>{copied===msg.id?"Copied":"Copy"}</button>
              {msg.goal?.kind==="target" && msg.goal.months===1 && i===messages.length-1 &&
                <button onClick={()=>handleAsk("What about over 3 months?")}>Spread over 3 months</button>}
              {!!msg.filters && i===messages.length-1 && <button onClick={()=>handleAsk("What about last month?")}>Last month</button>}
            </footer>
          </article>)}
        {!empty && !isThinking && <details className={styles.prompts}>
          <summary>More questions</summary>
          {planButton}
          {["Top spending category", "Top merchants", "Savings rate", "My subscriptions", "Find payments related to commuting"].map(q=>
            <button key={q} onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");void handleAsk(q)}}>{q}</button>)}
        </details>}
        {isThinking && <p className={styles.pending}>Checking your account&hellip;</p>}
      </div>
      <form className={styles.composer} onSubmit={e=>{e.preventDefault();void handleAsk()}}>
        <textarea ref={editor} rows={1} aria-label="Message Assistant" placeholder="Ask about your finances" value={input}
          maxLength={500} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{
            if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault();void handleAsk()}
          }}/>
        <button disabled={!input.trim() || isThinking} aria-label="Send message">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 20V4m-7 7 7-7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </form>
    </section>
  );
}
