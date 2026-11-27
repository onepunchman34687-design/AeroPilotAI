import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import FlightOperations from "./pages/FlightOperations";
import FlightSchedule from "./pages/FlightSchedule";
import Passengers from "./pages/Passengers";
import Reservations from "./pages/Reservations";
import CheckIn from "./pages/CheckIn";
import Fleet from "./pages/Fleet";
import Airports from "./pages/Airports";
import Alerts from "./pages/Alerts";
import Analytics from "./pages/Analytics";
import Assistant from "./pages/Assistant";
import SettingsPage from "./pages/Settings";

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 text-sm text-slate-400">
        <Spinner /> Restoring your operations session…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/overview"
        element={
          <Protected>
            <Overview />
          </Protected>
        }
      />
      <Route
        path="/operations"
        element={
          <Protected>
            <FlightOperations />
          </Protected>
        }
      />
      <Route
        path="/schedule"
        element={
          <Protected>
            <FlightSchedule />
          </Protected>
        }
      />
      <Route
        path="/passengers"
        element={
          <Protected>
            <Passengers />
          </Protected>
        }
      />
      <Route
        path="/reservations"
        element={
          <Protected>
            <Reservations />
          </Protected>
        }
      />
      <Route
        path="/check-in"
        element={
          <Protected>
            <CheckIn />
          </Protected>
        }
      />
      <Route
        path="/fleet"
        element={
          <Protected>
            <Fleet />
          </Protected>
        }
      />
      <Route
        path="/airports"
        element={
          <Protected>
            <Airports />
          </Protected>
        }
      />
      <Route
        path="/alerts"
        element={
          <Protected>
            <Alerts />
          </Protected>
        }
      />
      <Route
        path="/analytics"
        element={
          <Protected>
            <Analytics />
          </Protected>
        }
      />
      <Route
        path="/assistant"
        element={
          <Protected>
            <Assistant />
          </Protected>
        }
      />
      <Route
        path="/settings"
        element={
          <Protected>
            <SettingsPage />
          </Protected>
        }
      />
      <Route path="/" element={<Navigate to="/overview" replace />} />
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}
