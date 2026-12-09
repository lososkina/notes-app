import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute.jsx';
import { CategoriesProvider } from './context/CategoriesContext.jsx';
import { NoteFilterProvider } from './context/NoteFilterContext.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { EditorPage } from './pages/EditorPage.jsx';
import { CategoriesPage } from './pages/CategoriesPage.jsx';
import { TrashPage } from './pages/TrashPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage key="login" />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <LoginPage key="register" mode="register" />
          </PublicOnlyRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <CategoriesProvider>
              <NoteFilterProvider>
                <Layout />
              </NoteFilterProvider>
            </CategoriesProvider>
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<HomePage />} />
        <Route path="/notes/new" element={<EditorPage />} />
        <Route path="/notes/:id" element={<EditorPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/trash" element={<TrashPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
