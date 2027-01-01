"use client";
import ThemeButton from './ThemeButton'
import styles from "../app/dashboard/Dashboard.module.css";
import { useEffect, useState, useRef } from "react";
export type Tab =
  | "overview"
  | "transactions"
  | "analytics"
  | "subscriptions"
  | "budgets"
  | "assistant";
import { userService } from "../services/userService";
import Image from "next/image";
interface SidebarProps {
  activeTab: Tab;
  onNavigate: (tab: Tab) => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: Tab; label: string }[] = [
  {
    id: "overview",
    label: "Dashboard",

  },
  {
    id: "transactions",
    label: "Transactions",

  },
  {
    id: "analytics",
    label: "Analytics",

  },
  {
    id: "subscriptions",
    label: "Subscriptions",

  },
    {
    id: "budgets",
    label: "Budgets",

  },
  {
    id: "assistant",
    label: "AI Assistant",

  },
];

export default function Sidebar({
  activeTab,
  onNavigate,
  onLogout,
}: SidebarProps) {
  const [user, setUser] = useState<any>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const selected = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    selected.current?.scrollIntoView({block:"nearest",inline:"nearest"})
  }, [activeTab])
  const [imageError, setImageError] =
  useState(false)
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const data = await userService.getMe();
        setUser(data);
      } catch (error) {
      } finally {
        setLoadingUser(false);
      }
    };

    fetchUser();
  }, []);

  const initials =
    user?.name
      ?.split(" ")
      .map((word: string) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "U";
  return (
    <aside className={styles.sidebar}>
      <a href="/" className={styles.brand}>
        <Image src="/screenLogo.png" alt="" width={36} height={36}/>
        <div>cent<span>fluence</span><small>Wealth Dashboard</small></div>
      </a>
      <nav aria-label="Dashboard navigation">
        {NAV_ITEMS.map(item => (
          <button key={item.id} ref={activeTab===item.id?selected:null}
            aria-current={activeTab===item.id?"page":undefined}
            onClick={()=>onNavigate(item.id)}>
            {item.label}
          </button>
        ))}
      </nav>
      <ThemeButton/>
      <div className={styles.profile}>
        {user?.picture && !imageError ?
          <img src={user.picture} referrerPolicy="no-referrer" width={36} height={36} alt="Google profile" onError={()=>setImageError(true)} /> :
          <span>{initials}</span>}
        <div>{loadingUser?"":user?.name}<small>{user?.email}</small></div>
      </div>
      <button className={styles.logout} onClick={onLogout}>Log out</button>
    </aside>
  )
}
