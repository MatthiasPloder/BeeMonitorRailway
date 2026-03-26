import { HashRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import HistoryPage from './components/HistoryPage';
import AboutPage from './components/AboutPage';

export default function App() {
  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route
            path="*"
            element={
              <div className="text-center py-20">
                <h2 className="text-xl font-bold text-bee-text mb-2">404</h2>
                <p className="text-sm text-bee-muted">Seite nicht gefunden</p>
              </div>
            }
          />
        </Routes>
      </Layout>
    </HashRouter>
  );
}
