import { Suspense, useLayoutEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router'
import { ENEM_ENABLED } from '../../shared/features.js'
import BrandLoading from '../components/ui/brand-loading/brand-loading.jsx'
import { useAuth } from '../lib/auth/auth-provider.jsx'
import { useT } from '../lib/i18n/I18nProvider.jsx'
import { holdSplash, splashShowing } from '../lib/splash.js'
import LandingPage from '../pages/landing-page/landing-page.jsx'
import LoginPage from '../pages/login-page/login-page.jsx'
import { pages } from './lazy-pages.js'

const {
  ArticleEditorPage,
  ArticlePage,
  ArticlesPage,
  BoardPage,
  CommunitiesPage,
  CommunityNewPage,
  CommunityPage,
  DailyPage,
  ArenaPage,
  DuelLobbyPage,
  DuelPage,
  EventEditorPage,
  EventPage,
  EventsPage,
  ExamPage,
  ExamTopicPage,
  GlitchdlePage,
  GymPage,
  HuntPage,
  InterrogationPage,
  MessagesPage,
  NotesPage,
  PeoplePage,
  ProfilePage,
  ProgressPage,
  PublicNotePage,
  PublicProfilePage,
  StudyPage,
  TrailPage,
  WorldPage,
} = pages

export function RequireAuth({ children }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  return children
}

// A top-level "@handle" goes to that profile; anything else unknown goes home.
function AtHandle() {
  const { slug } = useParams()
  return <Navigate to={slug.startsWith('@') ? `/u/${slug.slice(1)}` : '/'} replace />
}

// Shown only on a first load while that page's chunk arrives (moving between pages is a transition,
// so the old page stays until the new one is ready). It keeps index.html's splash up until the page
// is there, so the first thing after the logo is the page itself; with the splash already gone, it
// shows the same screen.
function PageLoading() {
  const t = useT()
  const [covered] = useState(splashShowing)
  useLayoutEffect(() => holdSplash(), [])
  return covered ? null : <BrandLoading page label={t('app.loading')} />
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/board"
          element={
            <RequireAuth>
              <BoardPage />
            </RequireAuth>
          }
        />
        {/* Exam practice: the exam's topics, and a topic's real questions one at a time. Switched off
            (shared/features.js): an old link lands on the board. */}
        <Route
          path="/exams/:exam"
          element={
            ENEM_ENABLED ? (
              <RequireAuth>
                <ExamPage />
              </RequireAuth>
            ) : (
              <Navigate to="/board" replace />
            )
          }
        />
        <Route
          path="/exams/:exam/:topic"
          element={
            ENEM_ENABLED ? (
              <RequireAuth>
                <ExamTopicPage />
              </RequireAuth>
            ) : (
              <Navigate to="/board" replace />
            )
          }
        />
        <Route
          path="/gym/:id"
          element={
            <RequireAuth>
              <GymPage />
            </RequireAuth>
          }
        />
        <Route
          path="/interrogate/:caseId"
          element={
            <RequireAuth>
              <InterrogationPage />
            </RequireAuth>
          }
        />
        <Route
          path="/daily"
          element={
            <RequireAuth>
              <DailyPage />
            </RequireAuth>
          }
        />
        <Route
          path="/glitchdle"
          element={
            <RequireAuth>
              <GlitchdlePage />
            </RequireAuth>
          }
        />
        <Route
          path="/arena"
          element={
            <RequireAuth>
              <ArenaPage />
            </RequireAuth>
          }
        />
        <Route
          path="/hunt"
          element={
            <RequireAuth>
              <HuntPage />
            </RequireAuth>
          }
        />
        <Route
          path="/mundo"
          element={
            <RequireAuth>
              <WorldPage />
            </RequireAuth>
          }
        />
        <Route
          path="/duel"
          element={
            <RequireAuth>
              <DuelLobbyPage />
            </RequireAuth>
          }
        />
        <Route
          path="/duel/:id"
          element={
            <RequireAuth>
              <DuelPage />
            </RequireAuth>
          }
        />
        {/* One route for the list and an open note, so opening a note doesn't reload the list. */}
        <Route
          path="/notes/:id?"
          element={
            <RequireAuth>
              <NotesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/trail"
          element={
            <RequireAuth>
              <TrailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/progress"
          element={
            <RequireAuth>
              <ProgressPage />
            </RequireAuth>
          }
        />
        <Route
          path="/study"
          element={
            <RequireAuth>
              <StudyPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        {/* Public: works signed out. */}
        <Route path="/u/:handle" element={<PublicProfilePage />} />
        {/* "/@ada" is the short link people type: it opens /u/ada. */}
        <Route path="/:slug" element={<AtHandle />} />
        <Route path="/u/:handle/notes/:id" element={<PublicNotePage />} />
        <Route path="/people" element={<PeoplePage />} />
        {/* Community articles: reading is public, writing needs an account. */}
        <Route path="/articles" element={<ArticlesPage />} />
        <Route
          path="/articles/new"
          element={
            <RequireAuth>
              <ArticleEditorPage />
            </RequireAuth>
          }
        />
        <Route
          path="/articles/:id/edit"
          element={
            <RequireAuth>
              <ArticleEditorPage />
            </RequireAuth>
          }
        />
        <Route path="/articles/:id" element={<ArticlePage />} />
        {/* Community events: browsing is public, creating, joining and voting need an account. */}
        <Route path="/events" element={<EventsPage />} />
        <Route
          path="/events/new"
          element={
            <RequireAuth>
              <EventEditorPage />
            </RequireAuth>
          }
        />
        <Route
          path="/events/:id/edit"
          element={
            <RequireAuth>
              <EventEditorPage />
            </RequireAuth>
          }
        />
        <Route path="/events/:id" element={<EventPage />} />
        {/* Direct messages: the inbox and an open conversation on one route, so opening one keeps the list. */}
        <Route
          path="/messages/:id?"
          element={
            <RequireAuth>
              <MessagesPage />
            </RequireAuth>
          }
        />
        {/* Communities: reading is public, creating, joining and posting need an account. */}
        <Route path="/communities" element={<CommunitiesPage />} />
        <Route
          path="/communities/new"
          element={
            <RequireAuth>
              <CommunityNewPage />
            </RequireAuth>
          }
        />
        <Route path="/communities/:slug" element={<CommunityPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
