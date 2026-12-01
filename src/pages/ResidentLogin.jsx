import { API_URL } from "../config";

import React, { useState } from "react";
import { Mail, Lock, ArrowLeft, Recycle } from "lucide-react";

function ResidentLogin({ onBack, onRegister, onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);

      const response = await fetch(
        `${API_URL}/api/residents/login`,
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

      // Store resident details separately from administrator details.
      sessionStorage.setItem("residentToken", data.token);
      sessionStorage.setItem("residentId", data.resident.id);
      sessionStorage.setItem("residentName", data.resident.full_name);
      sessionStorage.setItem("residentEmail", data.resident.email);

      onLoginSuccess(data.resident);

    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-md">

        <button
          onClick={onBack}
          className="mb-6 flex items-center gap-2 text-gray-600 hover:text-green-700"
        >
          <ArrowLeft size={18} />
          Back to Home
        </button>

        <div className="rounded-2xl bg-white p-6 shadow-lg sm:p-8">

          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
              <Recycle size={30} />
            </div>

            <h1 className="text-2xl font-bold text-gray-800">
              Resident Login
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Log in to your WasteSmart resident account.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Email Address
              </label>

              <div className="flex items-center rounded-lg border px-3">
                <Mail size={18} className="text-gray-400" />

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@email.com"
                  className="w-full p-3 outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Password
              </label>

              <div className="flex items-center rounded-lg border px-3">
                <Lock size={18} className="text-gray-400" />

                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full p-3 outline-none"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-green-700 py-3 font-semibold text-white transition hover:bg-green-800 disabled:opacity-60"
            >
              {loading ? "Logging in..." : "Login"}
            </button>

          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Don't have an account?{" "}
            <button
              type="button"
              onClick={onRegister}
              className="font-semibold text-green-700 hover:underline"
            >
              Register
            </button>
          </p>

        </div>
      </div>
    </div>
  );
}

export default ResidentLogin;
