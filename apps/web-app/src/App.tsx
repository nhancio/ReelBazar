import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { RoleProvider, roleFromUser } from './context/RoleContext';
import { APP_NAME } from '@reelbazaar/config';
import { LoadingSpinner } from '@reelbazaar/ui';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import CreateReelPage from './pages/CreateReelPage';
import ProfilePage from './pages/ProfilePage';
import CollaborationsPage from './pages/CollaborationsPage';
import SingleReelPage from './pages/SingleReelPage';
import OnboardingPage from './pages/OnboardingPage';
import OnboardingRolePage from './pages/OnboardingRolePage';
import DiscoverPage from './pages/DiscoverPage';
import BrandMatchesPage from './pages/BrandMatchesPage';
import InfluencerSearchPage from './pages/InfluencerSearchPage';
import BrandPerformancePage from './pages/BrandPerformancePage';
import PayoutsPage from './pages/PayoutsPage';
import SocialCallbackPage from './pages/SocialCallbackPage';
import InfluencerHome from './spaces/influencer/InfluencerHome';
import BrandHome from './spaces/brand/BrandHome';

export default function App() {
  const { firebaseUser, loading, isRegistered, guestMode, user } = useAuth();
  const interests = user?.interests?.length ? user.interests : user?.productCategories || [];
  const needsOnboarding = Boolean(firebaseUser && !guestMode && user && (!user.username?.trim() || interests.length === 0));
  const needsRoleOnboarding = Boolean(firebaseUser && !guestMode && user && !user.role && !user.persona);
  const role = roleFromUser(user);
  const home = needsOnboarding ? '/onboarding' : needsRoleOnboarding ? '/onboarding/role' : role === 'brand' ? '/brand' : '/influencer';

  if (loading) {
    return (
      <div className="flex flex-col min-h-[var(--app-h)] w-full bg-white items-center justify-center px-6">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-[13px] font-semibold text-gray-500">Loading {APP_NAME}...</p>
      </div>
    );
  }

  // Not logged in
  if (!firebaseUser && !guestMode) {
    return (
      <Routes>
        <Route path="*" element={<AuthPage />} />
      </Routes>
    );
  }

  // Logged in but not registered (waiting for auto-registration)
  if (!isRegistered && !guestMode) {
    return (
      <div className="flex flex-col min-h-[var(--app-h)] w-full bg-white items-center justify-center px-6">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-[13px] font-semibold text-gray-500">Setting up your profile...</p>
      </div>
    );
  }

  // Fully authenticated
  return (
    <ErrorBoundary>
      <RoleProvider>
        <Routes>
          <Route path="/onboarding" element={needsOnboarding ? <OnboardingPage /> : <Navigate to={home} replace />} />
          <Route path="/onboarding/role" element={<OnboardingRolePage />} />
          <Route path="/social/:platform/callback" element={<SocialCallbackPage />} />
          <Route
            path="/influencer"
            element={needsRoleOnboarding ? <Navigate to="/onboarding/role" replace /> : role === 'influencer' ? <InfluencerHome /> : <Navigate to="/brand" replace />}
          />
          <Route
            path="/brand"
            element={needsRoleOnboarding ? <Navigate to="/onboarding/role" replace /> : role === 'brand' ? <BrandHome /> : <Navigate to="/influencer" replace />}
          />
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to={home} replace />} />
            <Route path="/reels" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <HomePage />} />
            <Route path="/reel/:reelId" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <SingleReelPage />} />
            <Route path="/create" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <CreateReelPage />} />
            <Route path="/profile" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <ProfilePage />} />
            <Route path="/profile/:userId" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <ProfilePage />} />
            <Route path="/discover" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <DiscoverPage />} />
            <Route path="/collaborations" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <CollaborationsPage />} />
            <Route path="/matches/brands" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <BrandMatchesPage />} />
            <Route path="/matches/influencers" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <InfluencerSearchPage />} />
            <Route path="/brand/performance" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <BrandPerformancePage />} />
            <Route path="/payouts" element={needsOnboarding ? <Navigate to="/onboarding" replace /> : <PayoutsPage />} />
          </Route>
          <Route path="*" element={<Navigate to={home} replace />} />
        </Routes>
      </RoleProvider>
    </ErrorBoundary>
  );
}
