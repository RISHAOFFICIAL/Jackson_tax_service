import { useState } from "react";
import { Link, useSearch } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, CheckCircle } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card, CardContent } from "../components/ui/Card";
import { getTrpcClient } from "../lib/trpc-client";

const resetSchema = z
  .object({
    newPassword: z.string().min(8, "New password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetForm = z.infer<typeof resetSchema>;

export default function ResetPassword() {
  const search = useSearch();
  const token = new URLSearchParams(search).get("token") || "";
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const form = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
  });

  const handleSubmit = async (data: ResetForm) => {
    setError("");
    setLoading(true);
    try {
      const client = getTrpcClient();
      await client.public.resetPassword.mutate({
        token,
        newPassword: data.newPassword,
      });
      setDone(true);
    } catch (err: any) {
      setError(err.message || "Could not reset your password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-20 px-4 bg-gradient-to-br from-gray-50 to-surface">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
            <KeyRound className="w-8 h-8 text-gold" />
          </div>
          <h1 className="text-3xl font-bold text-primary">Reset Password</h1>
          <p className="text-gray-500 mt-2">Choose a new password for your account.</p>
        </div>

        <Card>
          <CardContent className="p-6 sm:p-8">
            {!token ? (
              <div className="text-center">
                <p className="text-red-700 mb-6">
                  This reset link is missing its token. Request a new reset link
                  and open it from your email.
                </p>
                <Link
                  href="/forgot-password"
                  className="inline-block bg-gold text-primary font-semibold px-8 py-3 rounded-lg hover:bg-gold-light transition"
                >
                  Request a New Link
                </Link>
              </div>
            ) : done ? (
              <div className="text-center">
                <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
                <h2 className="text-xl font-bold text-primary mb-2">Password reset</h2>
                <p className="text-gray-600 mb-6">
                  Your password has been changed. Use your new password next time you sign in.
                </p>
                <Link
                  href="/login"
                  className="inline-block bg-gold text-primary font-semibold px-8 py-3 rounded-lg hover:bg-gold-light transition"
                >
                  Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
                    {error}
                  </div>
                )}
                <Input
                  label="New Password"
                  type="password"
                  placeholder="Min 8 characters"
                  error={form.formState.errors.newPassword?.message}
                  {...form.register("newPassword")}
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  placeholder="Repeat your new password"
                  error={form.formState.errors.confirmPassword?.message}
                  {...form.register("confirmPassword")}
                />
                <Button type="submit" variant="gold" className="w-full" size="lg" disabled={loading}>
                  <KeyRound className="w-5 h-5 mr-2" />
                  {loading ? "Resetting..." : "Reset Password"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
