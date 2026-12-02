import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CandidateBrief } from './pages/CandidateBrief';
import { CandidateDone } from './pages/CandidateDone';
import { CandidateWorkspace } from './pages/CandidateWorkspace';
import { EmployerDashboard } from './pages/EmployerDashboard';
import { Landing } from './pages/Landing';
import { NewAssessment } from './pages/NewAssessment';
import { Report } from './pages/Report';
import { AppProvider, useApp } from './state/AppContext';

function StorageWarningBanner() {
  const { storageWarning } = useApp();
  if (!storageWarning) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-[#d97706]"
    >
      {storageWarning}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <StorageWarningBanner />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/employer" element={<EmployerDashboard />} />
          <Route path="/employer/new" element={<NewAssessment />} />
          <Route path="/employer/report/:id" element={<Report />} />
          <Route path="/take/:token" element={<CandidateBrief />} />
          <Route path="/take/:token/work" element={<CandidateWorkspace />} />
          <Route path="/take/:token/done" element={<CandidateDone />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}
