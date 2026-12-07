import { useState } from "react";
import { Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, Mail, CheckCircle } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card, CardContent } from "../components/ui/Card";
import { getTrpcClient } from "../lib/trpc-client";

const forgotSchema = z.object({
  email: z.string().email("Please enter a valid email"),
});

type ForgotForm = z.infer<typeof forgotSchema>;

export default function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const form = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema),
  });

  const handleSubmit = async (data: ForgotForm) => {
    setError("");
    setLoading(true);
    try {
      const client = getTrpcClient();
      await client.public.requestPasswordReset.mutate({ email: data.email });
      setSent(true);
    } catch (err: any) {
      setError(err.message || "Could not send the reset email. Please try again.");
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
          <h1 className="text-3xl font-bold text-primary">Forgot Password</h1>
          <p className="text-gray-500 mt-2">
            Enter the email on your account and we will send you a link to reset it.
          </p>
        </div>

        <Card>
          <CardContent className="p-6 sm:p-8">
            {sent ? (
              <div className="text-center">
                <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
                <h2 className="text-xl font-bold text-primary mb-2">Check your inbox</h2>
                <p className="text-gray-600 mb-2">
                  If an account exists for that email, a reset link is on its way.
                  The link works once and expires in 1 hour.
                </p>
                <p className="text-gray-500 text-sm mb-6">
                  Do not see it? Check your spam folder.
                </p>
                <Link
                  href="/login"
                  className="inline-block bg-gold text-primary font-semibold px-8 py-3 rounded-lg hover:bg-gold-light transition"
                >
                  Back to Sign In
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
                  label="Email Address"
                  type="email"
                  placeholder="you@example.com"
                  error={form.formState.errors.email?.message}
                  {...form.register("email")}
                />
                <Button type="submit" variant="gold" className="w-full" size="lg" disabled={loading}>
                  <Mail className="w-5 h-5 mr-2" />
                  {loading ? "Sending..." : "Send Reset Link"}
                </Button>
                <div className="text-center pt-1">
                  <Link
                    href="/login"
                    className="text-sm text-primary hover:text-gold transition font-medium"
                  >
                    Back to Sign In
                  </Link>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
