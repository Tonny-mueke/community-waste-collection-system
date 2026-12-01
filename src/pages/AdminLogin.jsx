import { API_URL } from "../config";

import React from "react";
import { Leaf, LockKeyhole, Mail, ArrowLeft } from "lucide-react";

function AdminLogin({ onBack, onLoginSuccess }) {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/admin/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Login failed.");
        return;
      }

      sessionStorage.setItem("adminToken", data.token);
      sessionStorage.setItem("adminEmail", data.admin.email);

      onLoginSuccess();
    } catch (err) {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-green-50 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg sm:p-10">
        <button
          type="button"
          onClick={onBack}
          className="mb-8 flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-green-700"
        >
          <ArrowLeft size={18} />
          Back to Home
        </button>

        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-green-100">
            <Leaf size={34} className="text-green-700" />
          </div>

          <h1 className="text-3xl font-bold text-gray-900">
            WasteSmart
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Administrator Portal
          </p>
        </div>

        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-800">
            Welcome back
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Sign in to manage waste collection requests.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Admin email
            </label>

            <div className="flex items-center rounded-lg border border-gray-300 px-3 focus-within:border-green-600 focus-within:ring-2 focus-within:ring-green-100">
              <Mail size={18} className="text-gray-400" />

              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@wastesmart.co.ke"
                autoComplete="username"
                required
                className="w-full border-0 bg-transparent px-3 py-3 text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Password
            </label>

            <div className="flex items-center rounded-lg border border-gray-300 px-3 focus-within:border-green-600 focus-within:ring-2 focus-within:ring-green-100">
              <LockKeyhole size={18} className="text-gray-400" />

              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                className="w-full border-0 bg-transparent px-3 py-3 text-sm outline-none"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-green-700 py-3 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs leading-5 text-gray-500">
          Authorized administrators only.
        </p>
      </div>
    </div>
  );
}

export default AdminLogin;
