import { useState, useEffect } from "react";
import { useLocation, useSearch, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { GraduationCap, LogIn, UserPlus, Eye, EyeOff } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { useAuth } from "../lib/auth";
import { getTrpcClient } from "../lib/trpc-client";

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google sign-in is not set up yet. Please sign in with your email and password.",
  google_state_mismatch:
    "Google sign-in did not complete. Please try again.",
  google_failed: "Google sign-in failed. Please try again.",
};

// Google "G" logo (brand asset, inline SVG so no extra dependency).
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 mr-2" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { login } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Google sign-in returns here: /login?token=<app JWT> on success or
  // /login?error=<code> on failure. Exchange the token for the real
  // user record (correct role and approval status), store the session,
  // and send the user where they belong.
  useEffect(() => {
    const params = new URLSearchParams(search);
    const errorParam = params.get("error");
    if (errorParam) {
      setError(
        GOOGLE_ERROR_MESSAGES[errorParam] ||
          "Google sign-in failed. Please try again."
      );
      return;
    }
    const tokenParam = params.get("token");
    if (!tokenParam) return;
    setGoogleLoading(true);
    (async () => {
      try {
        const client = getTrpcClient(tokenParam);
        const me = await client.protected.getMe.query();
        if (!me) throw new Error("Google sign-in failed.");
        login(tokenParam, me as any);
        setLocation(me.role === "admin" ? "/admin" : "/student-portal");
      } catch {
        setError("Google sign-in failed. Please try again.");
      } finally {
        setGoogleLoading(false);
      }
    })();
    // Run once on mount for the redirect landing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const handleLogin = async (data: LoginForm) => {
    setError("");
    setLoading(true);
    try {
      const client = getTrpcClient();
      const result = await client.public.login.mutate(data);
      login(result.token, result.user as any);
      if ((result.user as any).role === "admin") {
        setLocation("/admin");
      } else {
        setLocation("/student-portal");
      }
    } catch (err: any) {
      setError(err.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (data: RegisterForm) => {
    setError("");
    setLoading(true);
    try {
      const client = getTrpcClient();
      const result = await client.public.register.mutate({
        name: data.name,
        email: data.email,
        password: data.password,
      });
      login(result.token, result.user as any);
      setLocation("/student-portal");
    } catch (err: any) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-20 px-4 bg-gradient-to-br from-gray-50 to-surface">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="w-8 h-8 text-gold" />
          </div>
          <h1 className="text-3xl font-bold text-primary">
            {isRegister ? "Create Account" : "Student Login"}
          </h1>
          <p className="text-gray-500 mt-2">
            {isRegister
              ? "Register for access to training materials"
              : "Sign in to access your training portal"}
          </p>
        </div>

        <Card>
          <CardContent className="p-6 sm:p-8">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-red-700 text-sm">
                {error}
              </div>
            )}

            <a
              href="/api/auth/google"
              className="flex items-center justify-center w-full bg-white border border-gray-300 text-gray-700 font-semibold px-4 py-3 rounded-lg hover:bg-gray-50 transition mb-4"
            >
              <GoogleIcon />
              {googleLoading ? "Signing in with Google..." : "Continue with Google"}
            </a>

            <div className="flex items-center gap-3 mb-6">
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-xs text-gray-400 font-medium">or</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            {isRegister ? (
              <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-4">
                <Input
                  label="Full Name"
                  placeholder="Austin Jackson"
                  error={registerForm.formState.errors.name?.message}
                  {...registerForm.register("name")}
                />
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="ajackstaxservice@gmail.com"
                  error={registerForm.formState.errors.email?.message}
                  {...registerForm.register("email")}
                />
                <div className="relative">
                  <Input
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Min 8 characters"
                    error={registerForm.formState.errors.password?.message}
                    {...registerForm.register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-[38px] text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <Input
                  label="Confirm Password"
                  type="password"
                  placeholder="Repeat your password"
                  error={registerForm.formState.errors.confirmPassword?.message}
                  {...registerForm.register("confirmPassword")}
                />
                <Button type="submit" variant="gold" className="w-full" size="lg" disabled={loading}>
                  <UserPlus className="w-5 h-5 mr-2" />
                  {loading ? "Creating Account..." : "Create Account"}
                </Button>
              </form>
            ) : (
              <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="ajackstaxservice@gmail.com"
                  error={loginForm.formState.errors.email?.message}
                  {...loginForm.register("email")}
                />
                <div className="relative">
                  <Input
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    error={loginForm.formState.errors.password?.message}
                    {...loginForm.register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-[38px] text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <Button type="submit" variant="gold" className="w-full" size="lg" disabled={loading}>
                  <LogIn className="w-5 h-5 mr-2" />
                  {loading ? "Signing In..." : "Sign In"}
                </Button>
                <div className="text-center pt-1">
                  <Link
                    href="/forgot-password"
                    className="text-sm text-primary hover:text-gold transition font-medium"
                  >
                    Forgot your password?
                  </Link>
                </div>
              </form>
            )}

            <div className="mt-6 text-center">
              <button
                onClick={() => {
                  setIsRegister(!isRegister);
                  setError("");
                }}
                className="text-sm text-primary hover:text-gold transition font-medium"
              >
                {isRegister
                  ? "Already have an account? Sign in"
                  : "Don't have an account? Register"}
              </button>
            </div>

          </CardContent>
        </Card>
      </div>
    </div>
  );
}