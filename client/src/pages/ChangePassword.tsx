import { useState } from "react";
import { Link } from "wouter";
import { KeyRound, ArrowLeft, CheckCircle } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { useAuth } from "../lib/auth";
import { getTrpcClient } from "../lib/trpc-client";

export default function ChangePassword() {
  const { isAuthenticated, isAdmin, token } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  const backHref = isAdmin ? "/admin" : "/student-portal";
  const backLabel = isAdmin ? "Back to Dashboard" : "Back to Portal";

  if (!isAuthenticated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="text-center">
          <KeyRound className="w-12 h-12 text-gold mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-primary mb-2">Sign in first</h1>
          <p className="text-muted mb-6">You need to be signed in to change your password.</p>
          <Link href="/login">
            <Button variant="gold">Login</Button>
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess(false);
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const client = getTrpcClient(token);
      await client.protected.changePassword.mutate({ currentPassword, newPassword });
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(err.message || "Could not change your password. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-start justify-center py-12 px-4" style={{ background: "#eef1f6" }}>
      <div className="w-full max-w-md">
        <Link href={backHref} className="inline-flex items-center gap-2 text-primary font-medium hover:text-gold-dark transition mb-6">
          <ArrowLeft className="w-4 h-4" /> {backLabel}
        </Link>
        <Card>
          <CardHeader>
            <h1 className="text-xl font-bold text-primary flex items-center">
              <KeyRound className="w-5 h-5 mr-2 text-gold" />
              Change Password
            </h1>
          </CardHeader>
          <CardContent>
            {success && (
              <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 rounded-lg p-3 mb-4 text-sm">
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
                Password changed. Use your new password next time you sign in.
              </div>
            )}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 mb-4 text-sm">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-primary mb-1">Current Password</label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-primary mb-1">New Password</label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
                <p className="text-xs text-gray-500 mt-1">At least 8 characters.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-primary mb-1">Confirm New Password</label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>
              <Button type="submit" variant="gold" className="w-full" disabled={saving}>
                {saving ? "Saving..." : "Change Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
