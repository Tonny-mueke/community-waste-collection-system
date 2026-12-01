import { API_URL } from "../config";
import React from "react";
import { Leaf, Lock, Mail, ArrowLeft } from "lucide-react";

function StaffLogin({ onBack, onLoginSuccess }) {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/staff/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email, password }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      sessionStorage.setItem("staffToken", data.token);
      sessionStorage.setItem("staffRole", data.staff.role);
      sessionStorage.setItem("staffName", data.staff.full_name);

      onLoginSuccess(data.staff);

    } catch (err) {
      setError(err.message || "Unable to log in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-5 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">

        <button
          onClick={onBack}
          className="mb-6 flex items-center gap-2 text-sm text-slate-600 hover:text-green-700"
        >
          <ArrowLeft size={18} />
          Back
        </button>

        <div className="mb-6 text-center">
          <Leaf className="mx-auto h-12 w-12 text-green-700" />

          <h1 className="mt-3 text-2xl font-bold text-green-900">
            WasteSmart Staff
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Driver and Waste Picker Login
          </p>
        </div>

        {error && (
          <p className="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">

          <div>
            <label className="mb-2 block text-sm font-medium">
              Email Address
            </label>

            <div className="flex items-center gap-2 rounded-lg border px-3">
              <Mail size={18} className="text-slate-400" />

              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="staff@example.com"
                className="w-full py-3 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Password
            </label>

            <div className="flex items-center gap-2 rounded-lg border px-3">
              <Lock size={18} className="text-slate-400" />

              <input
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="w-full py-3 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-green-700 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>

        </form>
      </div>
    </div>
  );
}

export default StaffLogin;