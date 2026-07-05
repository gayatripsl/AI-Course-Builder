import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return null; // avoid flicker while checking localStorage
  if (!user) return <Navigate to="/login" replace />;

  return children;
}
