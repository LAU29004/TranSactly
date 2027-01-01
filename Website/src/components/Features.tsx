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
  },
  {
    title: "Smart Financial Analytics",
    desc: "Visualize spending trends, category breakdowns, monthly performance, savings rate, and top merchants in real time.",
    tag: "Analytics",
    value: "24/7",
    change: "monitoring",
  },
  {
    title: "AI Financial Assistant",
    desc: "Ask questions about your finances and receive personalized insights, spending summaries, and actionable recommendations.",
    tag: "Copilot",
    value: "< 2s",
    change: "response",
  },
  {
    title: "Privacy & Security First",
    desc: "Protected with AES-256 encryption, secure authentication, and privacy-focused architecture for sensitive financial data.",
    tag: "Security",
    value: "AES-256",
    change: "encrypted",
  },
];

const screens = [
  ['transactions','Demo transaction history'],
  ['analytics','Spending analytics'],
  ['assistant','Financial assistant'],
  ['privacy','Account security and privacy'],
];

export default function Features() {
  const track = useRef<HTMLDivElement>(null);
  const [active,setActive] = useState(0);

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    let frame = 0;
    function measure() {
      frame = 0;
      if (!node) return;
      const stage = node.firstElementChild as HTMLElement;
      const distance = node.offsetHeight - stage.offsetHeight;
      if (distance <= 0) return;
      const progress = (parseFloat(getComputedStyle(stage).top) - node.getBoundingClientRect().top) / distance;
      setActive(Math.min(features.length - 1, Math.max(0, Math.floor(progress * features.length))));
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(node);
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('resize',schedule);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
    };
  }, []);

  return (
    <section className={styles.features} id="features" aria-labelledby="features-title">
      <header className={styles.intro}>
        <div>Features</div>
        <h2 id="features-title">Powered by <span>Financial Intelligence</span></h2>
        <p>AI-powered transaction analysis, intelligent categorization, financial insights, and secure money management — all in one platform.</p>
      </header>
      <div className={styles.track} ref={track}>
        <div className={styles.stage}>
          <div className={styles.phone}>
            <div className={styles.glass}>
              <div className={styles.strip} style={{transform:'translate3d(-'+active*100+'%,0,0)'}}>
                {screens.map(([name,alt],i)=>
                  <div className={styles.screen} key={name} aria-hidden={i!==active}>
                    <Image src={'/app/'+name+'.png'} alt={alt} fill unoptimized />
                  </div>)}
              </div>
            </div>
          </div>
          <div className={styles.deck}>
            <div className={styles.cards}>
              {features.map((f,i)=>
                <article key={f.title} className={styles.card} aria-hidden={active!==i}
                  style={{transform:'translateY('+ (i-active)*110 +'%)'}}>
                  <div className={styles.top}>
                    <span>0{i+1} / 04</span>
                    <strong>{f.value}<small>{f.change}</small></strong>
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                  <footer>{f.tag}</footer>
                </article>)}
            </div>
            <nav className={styles.progress} aria-label="Feature previews">
              {features.map((f,i)=><button key={f.title} aria-label={f.title} aria-current={i===active?'step':undefined}
                onClick={()=>{
                  const node = track.current;
                  if (!node) return;
                  const stage = node.firstElementChild as HTMLElement;
                  const travel = node.offsetHeight-stage.offsetHeight;
                  if (travel<=0) {setActive(i);return;}
                  window.scrollBy({top:node.getBoundingClientRect().top-parseFloat(getComputedStyle(stage).top)+travel*(i+.5)/features.length,
                    behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
                }} />)}
            </nav>
          </div>
        </div>
      </div>
    </section>
  );
}
