import { Navigate, Route, Routes } from 'react-router-dom';

import ChatWindow from './components/ChatWindow';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import SetupPassword from './pages/SetupPassword';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';

function HomeRedirect() {
  const { isAuthenticated } = useAuth();
  return <Navigate to={isAuthenticated ? '/chat' : '/login'} replace />;
}

export default function App() {
  return (
    <div className="h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col">
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/setup-password" element={<SetupPassword />} />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <ChatWindow />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
