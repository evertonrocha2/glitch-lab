import { useEffect } from 'react'
import { BrowserRouter } from 'react-router'
import { AssistantProvider } from '../lib/assistant/assistant-provider.jsx'
import { AuthProvider } from '../lib/auth/auth-provider.jsx'
import { MessageAlertsProvider } from '../lib/chat/message-alerts.jsx'
import { I18nProvider } from '../lib/i18n/I18nProvider.jsx'
import { ProgressProvider } from '../lib/progress/progress-provider.jsx'
import { StudyTimerProvider } from '../lib/timer/study-timer-provider.jsx'
import { appReady } from '../lib/splash.js'
import { preloadPages } from './lazy-pages.js'
import { AppRoutes } from './routes.jsx'

export default function App() {
  // The other pages' chunks download in the background once this one is up.
  useEffect(() => preloadPages(), [])
  // The first screen is up: index.html's splash can go (a page still waiting for its code holds it).
  useEffect(() => appReady(), [])
  return (
    <I18nProvider>
      <AuthProvider>
      <ProgressProvider>
      <MessageAlertsProvider>
        <StudyTimerProvider>
          <AssistantProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AssistantProvider>
        </StudyTimerProvider>
      </MessageAlertsProvider>
      </ProgressProvider>
      </AuthProvider>
    </I18nProvider>
  )
}
