import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import { Card } from "./components/ui/Card";
import { ErrorMessage } from "./components/ui/ErrorMessage";
import { envConfigError } from "./lib/supabaseClient";
import { LoginPage } from "./pages/LoginPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ClientsPage } from "./pages/ClientsPage";
import { ClientWorkspacePage } from "./pages/ClientWorkspacePage";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  if (envConfigError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base p-4">
        <div className="w-full max-w-lg">
          <Card title="Frontend configuration error">
            <ErrorMessage message={envConfigError} />
          </Card>
        </div>
      </div>
    );
  }

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<OverviewPage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route
              path="clients/:businessId"
              element={<ClientWorkspacePage />}
            />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
