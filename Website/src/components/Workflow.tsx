'use client'
import { useState } from 'react'
import styles from './styles/FAQ.module.css'

const faqs = [
  {q: 'Sign in with Google', a: 'Use the same Google account on your phone and the web to see the same activity.'},
  {q: 'Explore Demo mode', a: 'Explore simulated income, everyday purchases and recurring payments. New sample activity appears daily.'},
  {q: 'Add your own transactions', a: 'Switch to Manual mode to record income and expenses. Demo activity stays separate.'},
  {q: 'Set category budgets', a: 'Choose dates and spending limits, then track how much remains in each category.'},
  {q: 'Ask the assistant', a: 'Ask how much you spent this month, which merchants you use most or how much remains in your budgets.'},
  {q: 'Choose email reminders', a: 'Opt in for spending milestones, approaching deadlines and a final summary for the active mode.'},
]

export default function Workflow() {
  const [activeCount, setActiveCount] = useState(1)

  const handleNextStep = () => {
    if (activeCount < faqs.length) {
      setActiveCount((prev) => prev + 1)
    }
  }

  return (
    <section id="workflow" className={styles.faqSection}>
      <div className={styles.faqDotField} />

      <div className={styles.faqInner}>

        {/* Header */}
        <div className={styles.faqHeader}>
          <div className={styles.faqBadge}>
            <span className={styles.faqBadgePip} />
            How It Works
          </div>

          <h2 className={styles.faqHeading}>
            How{' '}
            <span className={styles.faqHeadingAccent}>centfluence works</span>
          </h2>

          <div className={styles.faqRule} />

          <p className={styles.faqSub}>
            From transactions to AI-powered financial intelligence in six simple steps.
          </p>
        </div>

        {/* Horizontal Timeline Flow layout */}
        <div className={styles.faqList}>
          {faqs.map((faq, i) => {
            const isVisible = i < activeCount
            return (
              <div
                key={i}
                hidden={!isVisible}
                className={`${styles.faqItem} ${isVisible ? styles.faqItemVisible : ''}`}
              >
                {/* Connector Graphics */}
                <div className={styles.faqStepTop}>
                  <div className={styles.faqStepNumber}>{i + 1}</div>
                  <div className={styles.faqStepLine} />
                </div>

                {/* Card Container Layout */}
                <div className={styles.faqBody}>
                  <h3 className={styles.faqQuestion}>Step {i + 1} · {faq.q}</h3>
                  <p className={styles.faqAnswer}>{faq.a}</p>
                </div>
              </div>
            )
          })}
        </div>

        {/* Action Button Trigger */}
        <div className={styles.faqActionSpace}>
          {activeCount < faqs.length && (
            <button className="action" onClick={handleNextStep}>
              See Next Step
            </button>
          )}
        </div>

      </div>
    </section>
  )
}
