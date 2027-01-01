'use client'
import {useSiteTheme} from './ThemeButton'
import Link from 'next/link'
import Stepper, { Step } from './Stepper'
import styles from './styles/FAQ.module.css'

const steps = [
  {q: 'Sign in with Google', a: 'Use the same Google account on your phone and the web to see the same activity.'},
  {q: 'Explore Demo mode', a: 'Explore simulated income, everyday purchases and recurring payments. New sample activity appears daily.'},
  {q: 'Add your own transactions', a: 'Switch to Manual mode to record income and expenses. Demo activity stays separate.'},
  {q: 'Set category budgets', a: 'Choose dates and spending limits, then track how much remains in each category.'},
  {q: 'Ask the assistant', a: 'Ask how much you spent this month, which merchants you use most or how much remains in your budgets.'},
  {q: 'Choose email reminders', a: 'Opt in for spending milestones, approaching deadlines and a final summary for the active mode.'},
]


const titles = ['Login', 'Demo', 'Manual', 'Budgets', 'AI', 'Alerts']

export default function Workflow() {
  const theme = useSiteTheme()
  return (
    <section id="workflow" className={styles.section} aria-labelledby="workflow-title">
      <div className={styles.inner}>
        <div>
          <p className={styles.eyebrow}>How it works</p>
          <h2 id="workflow-title">How <em>centfluence</em> works</h2>
          <p className={styles.subtitle}>From transactions to AI-powered financial intelligence in six simple steps.</p>
        </div>
        <Stepper
          initialStep={1}
          theme={theme}
          accentColor={theme === "dark" ? "#f5ce84" : "#152940"}
          indicator="numbers"
          orientation="horizontal"
          transition="slide"
          width={440}
          radius={24}
          frame
          linear={false}
          disableStepIndicators={false}
          showFooter
          backButtonText="Back"
          nextButtonText="Continue"
          completeButtonText="Complete"
          completedContent={
            <div className={styles.copy}>
              <h3>Ready to try centfluence?</h3>
              <p>Sign in to explore Demo mode or start recording your own transactions.</p>
              <Link href="/login" className="action primary">Get started</Link>
            </div>
          }
        >
          {steps.map(({ q, a }, index) => (
            <Step key={q} title={titles[index]}>
              <div className={styles.copy}>
                <span className={styles.eyebrow}>Step {index + 1} of {steps.length}</span>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            </Step>
          ))}
        </Stepper>
      </div>
    </section>
  )
}
