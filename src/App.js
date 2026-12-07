import React, { Suspense, lazy, useEffect, useRef } from "react";
import { Route, Switch, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ErrorBoundary from "./components/ErrorBoundary";
import ServerWaking from "./components/ServerWaking";
import { ProtectedRoute, ScrollManager, Spinner } from "./components/common";
import { useUi } from "./context/UiContext";
import Home from "./pages/Home";

// Every page except the home page is downloaded only when it's first opened.
const Discover = lazy(() => import(/* webpackChunkName: "page-discover" */ "./pages/Discover"));
const CampaignDetail = lazy(() => import(/* webpackChunkName: "page-campaign" */ "./pages/CampaignDetail"));
const StartCampaign = lazy(() => import(/* webpackChunkName: "page-start" */ "./pages/StartCampaign"));
const EditCampaign = lazy(() => import(/* webpackChunkName: "page-start" */ "./pages/StartCampaign").then((m) => ({ default: m.EditCampaign })));
const Dashboard = lazy(() => import(/* webpackChunkName: "page-dashboard" */ "./pages/Dashboard"));
const Admin = lazy(() => import(/* webpackChunkName: "page-admin" */ "./pages/Admin"));
const Login = lazy(() => import(/* webpackChunkName: "page-auth" */ "./pages/Auth").then((m) => ({ default: m.Login })));
const Register = lazy(() => import(/* webpackChunkName: "page-auth" */ "./pages/Auth").then((m) => ({ default: m.Register })));
const HowItWorks = lazy(() => import(/* webpackChunkName: "page-info" */ "./pages/Info").then((m) => ({ default: m.HowItWorks })));
const Stories = lazy(() => import(/* webpackChunkName: "page-info" */ "./pages/Info").then((m) => ({ default: m.Stories })));
const NotFound = lazy(() => import(/* webpackChunkName: "page-notfound" */ "./pages/NotFound"));

export default function App() {
  const { pathname } = useLocation();
  const { t } = useUi();
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const mainRef = useRef(null);
  const firstRender = useRef(true);

  // After navigating, move focus to the page so screen readers announce it.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (mainRef.current) mainRef.current.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        {t("common.skip")}
      </a>
      <ScrollManager />
      <ServerWaking />
      {!isAuthPage && <Navbar />}
      <main className="app__main" id="main" tabIndex={-1} ref={mainRef}>
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<Spinner />}>
            <Switch>
              <Route exact path="/" component={Home} />
              <Route path="/discover" component={Discover} />
              <ProtectedRoute path="/campaigns/:id/edit" component={EditCampaign} />
              <Route path="/campaigns/:id" component={CampaignDetail} />
              <Route path="/how-it-works" component={HowItWorks} />
              <Route path="/stories" component={Stories} />
              <Route path="/login" component={Login} />
              <Route path="/register" component={Register} />
              <ProtectedRoute path="/start" component={StartCampaign} />
              <ProtectedRoute path="/dashboard" component={Dashboard} />
              <ProtectedRoute path="/admin" component={Admin} />
              <Route component={NotFound} />
            </Switch>
          </Suspense>
        </ErrorBoundary>
      </main>
      {!isAuthPage && <Footer />}
    </div>
  );
}
