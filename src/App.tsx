import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { AccessibilitySettingsSync } from "@/hooks/useAccessibilitySettings";
import { MoodSync } from "@/hooks/useMood";
import Index from "./pages/Index";
import SchoolEntry from "./pages/SchoolEntry";

import HelpPage from "./pages/HelpPage";
import HelpDetailPage from "./pages/HelpDetailPage";
import HelpArticlePage from "./pages/HelpArticlePage";
import LegacyHelpRedirect from "@/components/help/LegacyHelpRedirect";
import Auth from "./pages/Auth";
import OAuthConsent from "./pages/OAuthConsent";
import ResetPassword from "./pages/ResetPassword";
import ForgotPassword from "./pages/ForgotPassword";
import ResetHeslo from "./pages/ResetHeslo";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";

import SubjectPage from "./pages/SubjectPage";
import TopicPage from "./pages/TopicPage";
import LessonPage from "./pages/LessonPage";
import PodcastDetailPage from "./pages/PodcastDetailPage";
import StudentDashboard from "./pages/StudentDashboard";
import TeacherDashboard from "./pages/TeacherDashboard";
import TeacherPracticeDiary from "./pages/TeacherPracticeDiary";
import TeacherPracticeEmployers from "./pages/TeacherPracticeEmployers";
import StudentPracticeDiary from "./pages/StudentPracticeDiary";
import PracticeWorkplaceInvitation from "./pages/PracticeWorkplaceInvitation";
import TeacherClassroomTools from "./pages/TeacherClassroomTools";
import TextbooksPage from "./pages/TextbooksPage";
import ProfilePage from "./pages/ProfilePage";
import TeacherTextbooks from "./pages/TeacherTextbooks";
import TeacherPresentations from "./pages/TeacherPresentations";
import TeacherLessons from "./pages/TeacherLessons";
import StudentTextbooks from "./pages/StudentTextbooks";
import StudentTextbookDetail from "./pages/StudentTextbookDetail";
import ActivitiesPage from "./pages/ActivitiesPage";
import ProtectedRoute from "./components/ProtectedRoute";
import TeacherGameScreen from "./pages/TeacherGameScreen";
import StudentGameJoin from "./pages/StudentGameJoin";
import StudentGamePlay from "./pages/StudentGamePlay";
import StudioPage from "./pages/StudioPage";
import LiveTeacherScreen from "./pages/LiveTeacherScreen";
import LiveProjectorScreen from "./pages/LiveProjectorScreen";
import PresenterRemote from "./pages/PresenterRemote";
import StudentPortfolio from "./pages/StudentPortfolio";
import StudentBooks from "./pages/StudentBooks";
import MyNotebook from "./pages/MyNotebook";
import StudentCheatsheets from "./pages/StudentCheatsheets";
import PortfolioView from "./pages/PortfolioView";
import TeacherAssignments from "./pages/TeacherAssignments";
import StudentAssignments from "./pages/StudentAssignments";
import StudentLeaderboard from "./pages/StudentLeaderboard";
import StudentAssignmentPlayer from "./pages/StudentAssignmentPlayer";
import LegacyAssignmentRedirect from "@/components/assignments/LegacyAssignmentRedirect";
import TeacherClasses from "./pages/TeacherClasses";
import TeacherClassDetail from "./pages/TeacherClassDetail";
import TeacherResults from "./pages/TeacherResults";
import TeacherReviewQueue from "./pages/TeacherReviewQueue";
import ParentDashboard from "./pages/ParentDashboard";
import ParentMessages from "./pages/ParentMessages";
import TeacherParentMessages from "./pages/TeacherParentMessages";
import GdprPage from "./pages/GdprPage";
import TermsPage from "./pages/TermsPage";
import LicencePage from "./pages/LicencePage";
import VerifyCertificate from "./pages/VerifyCertificate";
import TodoPage from "./pages/TodoPage";
import StudentCalendar from "./pages/StudentCalendar";
import StudentSubjectClass from "./pages/StudentSubjectClass";
import StudentSchedule from "./pages/StudentSchedule";
import StudentSubjects from "./pages/StudentSubjects";
import TeacherCalendar from "./pages/TeacherCalendar";
import SchoolMeetings from "./pages/SchoolMeetings";
import NotificationsPage from "./pages/NotificationsPage";
import MessagesPage from "./pages/MessagesPage";
import TeacherWorksheets from "./pages/TeacherWorksheets";
import WorksheetEditor from "./pages/WorksheetEditor";
import StudentWorksheetView from "./pages/StudentWorksheetView";
import TeacherNotifications from "./pages/TeacherNotifications";
import TeacherLessonPlans from "./pages/TeacherLessonPlans";
import TeacherLessonPlanEditor from "./pages/TeacherLessonPlanEditor";
import TeacherSuggestByMethod from "./pages/TeacherSuggestByMethod";
import TeacherSchedule from "./pages/TeacherSchedule";
import TeacherReservations from "./pages/TeacherReservations";
import TeacherMediaLibrary from "./pages/TeacherMediaLibrary";
import TeacherSubjectClass from "./pages/TeacherSubjectClass";
import TeacherSubjects from "./pages/TeacherSubjects";
import TeacherSubjectDetail from "./pages/TeacherSubjectDetail";
import TeacherSubjectGroups from "./pages/TeacherSubjectGroups";
import TeacherMethods from "./pages/TeacherMethods";
import TeacherCurriculumPlans from "./pages/TeacherCurriculumPlans";
import TeacherRubrics from "./pages/TeacherRubrics";
import TeacherQuestionBank from "./pages/TeacherQuestionBank";
import TeacherBezliStart from "./pages/TeacherBezliStart";
import StudentMethods from "./pages/StudentMethods";
import StudentPractice from "./pages/StudentPractice";
import SchoolAdmin from "./pages/SchoolAdmin";
import BezliMarketPage from "./pages/BezliMarketPage";
import SharedWithMe from "./pages/SharedWithMe";
import FollowedCreators from "./pages/FollowedCreators";
import AvatarEditor from "./pages/AvatarEditor";
import TeacherAcademy from "./pages/TeacherAcademy";
import StudentAcademy from "./pages/StudentAcademy";
import ParentAcademy from "./pages/ParentAcademy";
import TeacherFromMaterial from "./pages/TeacherFromMaterial";
import StudentFromMaterial from "./pages/StudentFromMaterial";
import ViewAsBanner from "./components/ViewAsBanner";
import PreviewStudentBanner from "./components/PreviewStudentBanner";
import DemoBanner from "./components/demo/DemoBanner";
import DemoPage from "./pages/DemoPage";
import PublicSiteAssistant from "./components/PublicSiteAssistant";




const queryClient = new QueryClient();

const AppContent = () => {
  const location = useLocation();
  // Employer sessions must not initialize the user's auth shell or public assistant.
  if (location.pathname === "/praxe/pozvanka") return <PracticeWorkplaceInvitation />;
  return (
        <AuthProvider>
          <AccessibilitySettingsSync />
          <MoodSync />
          <ViewAsBanner />
          <PreviewStudentBanner />
          <DemoBanner />
          <PublicSiteAssistant />
          <Routes>
            <Route path="/" element={<Index />} />

            <Route path="/s/:slug" element={<SchoolEntry />} />



           <Route path="/auth" element={<Auth />} />
            <Route path="/demo" element={<DemoPage />} />

            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/zapomenute-heslo" element={<ForgotPassword />} />
            <Route path="/reset-heslo" element={<ResetHeslo />} />
            <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
            <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
            <Route path="/skola" element={<ProtectedRoute><SchoolAdmin /></ProtectedRoute>} />
            <Route path="/student" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
            <Route path="/ucitel" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherDashboard /></ProtectedRoute>} />
            <Route path="/ucitel/digitalni-denik" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherPracticeDiary /></ProtectedRoute>} />
            <Route path="/ucitel/zamestnavatele" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherPracticeEmployers /></ProtectedRoute>} />
            <Route path="/student/digitalni-denik" element={<ProtectedRoute allowedRoles={["user"]}><StudentPracticeDiary /></ProtectedRoute>} />
            <Route path="/ucitel/nastroje" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherClassroomTools /></ProtectedRoute>} />
            <Route path="/rodic" element={<ProtectedRoute><ParentDashboard /></ProtectedRoute>} />
            <Route path="/rodic/zpravy" element={<ProtectedRoute><ParentMessages /></ProtectedRoute>} />
            <Route path="/ucitel/zpravy-rodicu" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherParentMessages /></ProtectedRoute>} />
            <Route path="/ucitel/tridy" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherClasses /></ProtectedRoute>} />
            <Route path="/ucitel/tridy/:id" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherClassDetail /></ProtectedRoute>} />
            <Route path="/ucitel/vysledky" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherResults /></ProtectedRoute>} />
            <Route path="/ucitel/ke-kontrole" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherReviewQueue /></ProtectedRoute>} />
            <Route path="/profil" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/podcast/:episodeId" element={<PodcastDetailPage />} />
            <Route path="/ucebnice" element={<ProtectedRoute><TextbooksPage /></ProtectedRoute>} />
            <Route path="/ucebnice/:subjectId" element={<ProtectedRoute><SubjectPage /></ProtectedRoute>} />
            <Route path="/ucebnice/:subjectId/:grade/:topicSlug" element={<ProtectedRoute><TopicPage /></ProtectedRoute>} />
            <Route path="/ucebnice/:subjectId/:grade/:topicSlug/:lessonSlug" element={<ProtectedRoute><LessonPage /></ProtectedRoute>} />
            <Route path="/ucitel/ucebnice" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherTextbooks /></ProtectedRoute>} />
            <Route path="/ucitel/ucebnice/:textbookId" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherTextbooks /></ProtectedRoute>} />
            <Route path="/ucitel/ucebnice/:textbookId/lekce" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherLessons /></ProtectedRoute>} />
            <Route path="/ucitel/prezentace" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherPresentations /></ProtectedRoute>} />
            <Route path="/ucitel/ulohy" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherAssignments /></ProtectedRoute>} />
            <Route path="/student/ucebnice" element={<ProtectedRoute><StudentTextbooks /></ProtectedRoute>} />
            <Route path="/student/ucebnice/:textbookId" element={<ProtectedRoute><StudentTextbookDetail /></ProtectedRoute>} />
            <Route path="/student/ulohy" element={<ProtectedRoute><StudentAssignments /></ProtectedRoute>} />
            <Route path="/student/zebricek" element={<ProtectedRoute><StudentLeaderboard /></ProtectedRoute>} />
            <Route path="/student/portfolio" element={<ProtectedRoute><StudentPortfolio /></ProtectedRoute>} />
            <Route path="/student/sesit" element={<ProtectedRoute><MyNotebook /></ProtectedRoute>} />
            <Route path="/student/tahaky" element={<ProtectedRoute allowedRoles={["user"]}><StudentCheatsheets /></ProtectedRoute>} />
            <Route path="/ucitel/sesit" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><MyNotebook /></ProtectedRoute>} />
            <Route path="/student/knihy" element={<ProtectedRoute><StudentBooks /></ProtectedRoute>} />
            <Route path="/portfolio/:studentId" element={<ProtectedRoute><PortfolioView /></ProtectedRoute>} />
            <Route path="/student/ulohy/:assignmentId" element={<ProtectedRoute><StudentAssignmentPlayer /></ProtectedRoute>} />
            <Route path="/n/:assignmentId" element={<LegacyAssignmentRedirect />} />
            <Route path="/aktivity" element={<ActivitiesPage />} />
            <Route path="/hra/ucitel/:sessionId" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherGameScreen /></ProtectedRoute>} />
            <Route path="/hra/pripojit" element={<StudentGameJoin />} />
            {/* Krátké adresy z lobby a starších materiálů – vedou na připojení ke hře. */}
            <Route path="/hra" element={<StudentGameJoin />} />
            <Route path="/live" element={<StudentGameJoin />} />
            <Route path="/hra/hrac/:sessionId" element={<StudentGamePlay />} />
            <Route path="/ucitel/studio" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><StudioPage /></ProtectedRoute>} />
            <Route path="/ucitel/hry" element={<Navigate to="/ucitel/studio?tab=hry" replace />} />
            <Route path="/live/ucitel/:sessionId" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><LiveTeacherScreen /></ProtectedRoute>} />
            <Route path="/live/projektor/:sessionId" element={<LiveProjectorScreen />} />
            <Route path="/prezentace/ovladani/:sessionId" element={<ProtectedRoute><PresenterRemote /></ProtectedRoute>} />
            <Route path="/live/pripojit" element={<StudentGameJoin />} />
            <Route path="/live/student/:sessionId" element={<StudentGamePlay />} />
            <Route path="/napoveda" element={<HelpPage />} />
            {/* Staré adresy nápovědy – ať uložené a sdílené odkazy dál fungují. */}
            <Route path="/help" element={<Navigate to="/napoveda" replace />} />
            <Route path="/pomoc" element={<Navigate to="/napoveda" replace />} />
            <Route path="/napoveda/clanek/:slug" element={<LegacyHelpRedirect />} />
            <Route path="/help/:slug" element={<LegacyHelpRedirect />} />
            <Route path="/pomoc/:slug" element={<LegacyHelpRedirect />} />
            <Route path="/napoveda/guide/:slug" element={<LegacyHelpRedirect />} />
            <Route path="/napoveda/pruvodce/:guideId" element={<HelpDetailPage />} />
            <Route path="/napoveda/:slug" element={<HelpArticlePage />} />
            <Route path="/gdpr" element={<GdprPage />} />
            <Route path="/podminky" element={<TermsPage />} />
            <Route path="/licence" element={<LicencePage />} />
            <Route path="/overit/:certificateNumber" element={<VerifyCertificate />} />

            <Route path="/todo" element={<ProtectedRoute><TodoPage /></ProtectedRoute>} />
            <Route path="/student/kalendar" element={<ProtectedRoute><StudentCalendar /></ProtectedRoute>} />
            <Route path="/student/rozvrh" element={<ProtectedRoute><StudentSchedule /></ProtectedRoute>} />
            <Route path="/student/predmety" element={<ProtectedRoute><StudentSubjects /></ProtectedRoute>} />
            <Route path="/student/predmet/:subjectId/trida/:classId" element={<ProtectedRoute><StudentSubjectClass /></ProtectedRoute>} />
            <Route path="/student/predmet/:subjectId/skupina/:groupId" element={<ProtectedRoute><StudentSubjectClass /></ProtectedRoute>} />
            <Route path="/ucitel/porady" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><SchoolMeetings /></ProtectedRoute>} />
            <Route path="/ucitel/kalendar" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherCalendar /></ProtectedRoute>} />
            <Route path="/notifikace" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/zpravy" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
            <Route path="/zpravy/nahlaseni/:reportId" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
            <Route path="/ucitel/pracovni-listy" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherWorksheets /></ProtectedRoute>} />
            <Route path="/ucitel/pracovni-listy/:id" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><WorksheetEditor /></ProtectedRoute>} />
            <Route path="/student/pracovni-list/:id" element={<ProtectedRoute><StudentWorksheetView /></ProtectedRoute>} />
            <Route path="/ucitel/notifikace" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherNotifications /></ProtectedRoute>} />
            <Route path="/ucitel/plany-hodin" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherLessonPlans /></ProtectedRoute>} />
            <Route path="/ucitel/plany-hodin/:id" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherLessonPlanEditor /></ProtectedRoute>} />
            <Route path="/ucitel/navrh-podle-metody" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSuggestByMethod /></ProtectedRoute>} />
            <Route path="/ucitel/rozvrh" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSchedule /></ProtectedRoute>} />
            <Route path="/ucitel/rezervace" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherReservations /></ProtectedRoute>} />
            <Route path="/ucitel/media" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherMediaLibrary /></ProtectedRoute>} />
            <Route path="/ucitel/predmety" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSubjects /></ProtectedRoute>} />
            <Route path="/ucitel/predmety/:subjectId" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSubjectDetail /></ProtectedRoute>} />
            <Route path="/ucitel/predmet/:subjectId/trida/:classId" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSubjectClass /></ProtectedRoute>} />
            <Route path="/ucitel/predmet/:subjectId/skupina/:groupId" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSubjectClass /></ProtectedRoute>} />
            <Route path="/ucitel/vyuka/:subjectId/trida/:classId" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSubjectClass /></ProtectedRoute>} />
            <Route path="/ucitel/vyuka/:subjectId/skupina/:groupId" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSubjectClass /></ProtectedRoute>} />

            <Route path="/ucitel/metody" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherMethods /></ProtectedRoute>} />
            <Route path="/ucitel/svp" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherCurriculumPlans /></ProtectedRoute>} />
            <Route path="/ucitel/rubriky" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherRubrics /></ProtectedRoute>} />
            <Route path="/ucitel/banka-otazek" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherQuestionBank /></ProtectedRoute>} />
            <Route path="/ucitel/skupiny" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherSubjectGroups /></ProtectedRoute>} />
            <Route path="/ucitel/bezlistart" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherBezliStart /></ProtectedRoute>} />

            <Route path="/student/metody" element={<ProtectedRoute><StudentMethods /></ProtectedRoute>} />
            <Route path="/student/ucim-se" element={<Navigate to="/student/metody" replace />} />
            <Route path="/student/metody/:slug/procviceni" element={<ProtectedRoute><StudentPractice /></ProtectedRoute>} />
            <Route path="/bezlimarket" element={<ProtectedRoute><BezliMarketPage /></ProtectedRoute>} />
            <Route path="/ucitel/sdileno-se-mnou" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><SharedWithMe /></ProtectedRoute>} />
            <Route path="/ucitel/sledovani-tvurci" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><FollowedCreators /></ProtectedRoute>} />
            <Route path="/marketplace" element={<Navigate to="/bezlimarket" replace />} />
            <Route path="/marketplace/:id" element={<Navigate to="/bezlimarket" replace />} />
            <Route path="/ucitel/publikace" element={<Navigate to="/bezlimarket" replace />} />
            <Route path="/avatar" element={<ProtectedRoute><AvatarEditor /></ProtectedRoute>} />
            <Route path="/ucitel/akademie" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherAcademy /></ProtectedRoute>} />
            <Route path="/student/akademie" element={<ProtectedRoute><StudentAcademy /></ProtectedRoute>} />
            <Route path="/rodic/akademie" element={<ProtectedRoute><ParentAcademy /></ProtectedRoute>} />
            <Route path="/ucitel/z-materialu" element={<ProtectedRoute allowedRoles={["teacher", "lektor", "school_admin", "admin"]}><TeacherFromMaterial /></ProtectedRoute>} />
            <Route path="/student/z-materialu" element={<ProtectedRoute><StudentFromMaterial /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />

          </Routes>
        </AuthProvider>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
