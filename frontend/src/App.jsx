import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AppShell from "./components/AppShell";
import MassesPage from "./pages/MassesPage";
import MassEditorPage from "./pages/MassEditorPage";
import LibraryPage from "./pages/LibraryPage";
import SongEditorPage from "./pages/SongEditorPage";
import StagePage from "./pages/StagePage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<MassesPage />} />
          <Route path="/roteiro/:id" element={<MassEditorPage />} />
          <Route path="/cantos" element={<LibraryPage />} />
          <Route path="/cantos/:id" element={<SongEditorPage />} />
        </Route>
        <Route path="/palco/:massId" element={<StagePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
