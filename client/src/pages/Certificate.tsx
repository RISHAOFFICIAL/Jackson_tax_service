import { useEffect, useState } from "react";
import { Link, useParams } from "wouter";
import { Printer, ArrowLeft, Award } from "lucide-react";
import { Button } from "../components/ui/Button";
import { useAuth } from "../lib/auth";
import { getTrpcClient } from "../lib/trpc-client";

interface CertificateRecord {
  id: number;
  userId: number;
  bundleId: string;
  bundleName: string;
  issuedAt: string;
  certificateUrl: string | null;
}

export default function Certificate() {
  const params = useParams<{ userId: string; bundleId: string }>();
  const { isAuthenticated, user, token } = useAuth();
  const [cert, setCert] = useState<CertificateRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const client = getTrpcClient(token);
        const certs = (await client.protected.getCertificates.query()) as CertificateRecord[];
        const found = certs.find((c) => c.bundleId === params.bundleId);
        if (!found) {
          setError("We could not find that certificate on your account.");
        } else {
          setCert(found);
        }
      } catch (err: any) {
        setError(err.message || "Could not load your certificate.");
      } finally {
        setLoading(false);
      }
    })();
  }, [isAuthenticated, token, params.bundleId]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="text-center">
          <Award className="w-12 h-12 text-gold mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-primary mb-2">Sign in to view your certificate</h1>
          <p className="text-muted mb-6">Certificates are tied to your student account.</p>
          <Link href="/login">
            <Button variant="gold">Student Login</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-muted">Loading your certificate...</p>
      </div>
    );
  }

  if (error || !cert) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-primary mb-2">Certificate not found</h1>
          <p className="text-muted mb-6">{error}</p>
          <Link href="/student-portal">
            <Button variant="gold">Back to Student Portal</Button>
          </Link>
        </div>
      </div>
    );
  }

  const issued = new Date(cert.issuedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="py-10 px-4" style={{ background: "#eef1f6" }}>
      <style>{`
        @media print {
          @page { size: landscape; margin: 0; }
          body * { visibility: hidden; }
          #jts-certificate, #jts-certificate * { visibility: visible; }
          #jts-certificate {
            position: absolute; inset: 0; width: 100%; height: 100%;
            box-shadow: none !important; margin: 0 !important;
          }
          .cert-actions { display: none !important; }
        }
      `}</style>

      {/* Actions (screen only) */}
      <div className="cert-actions max-w-5xl mx-auto flex items-center justify-between mb-6">
        <Link href="/student-portal" className="inline-flex items-center gap-2 text-primary font-medium hover:text-gold-dark transition">
          <ArrowLeft className="w-4 h-4" /> Back to Portal
        </Link>
        <Button variant="gold" onClick={() => window.print()}>
          <Printer className="w-4 h-4 mr-2" /> Print / Save as PDF
        </Button>
      </div>

      {/* Certificate */}
      <div
        id="jts-certificate"
        className="max-w-5xl mx-auto shadow-2xl"
        style={{
          background: "#fdfaf3",
          border: "3px solid #0c1729",
          padding: "10px",
          aspectRatio: "11 / 8.5",
        }}
      >
        <div
          style={{
            border: "1.5px solid #c19a3d",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4.5% 6%",
            textAlign: "center",
            boxSizing: "border-box",
          }}
        >
          {/* Header */}
          <div>
            <div
              style={{
                width: 56,
                height: 56,
                background: "#c19a3d",
                borderRadius: 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 10px",
              }}
            >
              <span style={{ color: "#0c1729", fontWeight: 800, fontSize: 20, fontFamily: "var(--font-display)" }}>JT</span>
            </div>
            <p style={{ letterSpacing: "0.32em", fontSize: 13, fontWeight: 700, color: "#0c1729", margin: 0 }}>
              JACKSON TAX SERVICE
            </p>
            <p style={{ letterSpacing: "0.18em", fontSize: 10, color: "#8a6d2b", margin: "4px 0 0" }}>
              FERNDALE, MICHIGAN
            </p>
          </div>

          {/* Title */}
          <div>
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: 44, color: "#0c1729", margin: "0 0 8px", fontWeight: 700 }}>
              Certificate of Completion
            </h1>
            <div style={{ width: 120, height: 2, background: "#c19a3d", margin: "0 auto" }} />
          </div>

          {/* Recipient */}
          <div>
            <p style={{ fontSize: 13, letterSpacing: "0.14em", color: "#5b6472", margin: "0 0 6px", textTransform: "uppercase" }}>
              This is to certify that
            </p>
            <p style={{ fontFamily: "var(--font-display)", fontSize: 38, color: "#0c1729", margin: "0 0 6px", fontWeight: 700 }}>
              {user?.name}
            </p>
            <p style={{ fontSize: 14, color: "#5b6472", margin: "0 0 6px" }}>has successfully completed the course</p>
            <p style={{ fontFamily: "var(--font-display)", fontSize: 24, color: "#8a6d2b", margin: 0, fontWeight: 600 }}>
              {cert.bundleName}
            </p>
          </div>

          {/* Footer */}
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", width: "100%" }}>
            <div style={{ textAlign: "left", minWidth: 170 }}>
              <p style={{ fontSize: 15, color: "#0c1729", margin: "0 0 4px", fontWeight: 600 }}>{issued}</p>
              <div style={{ borderTop: "1px solid #0c1729", paddingTop: 4 }}>
                <p style={{ fontSize: 10, letterSpacing: "0.14em", color: "#5b6472", margin: 0, textTransform: "uppercase" }}>Date Issued</p>
              </div>
            </div>

            {/* Seal */}
            <div
              style={{
                width: 84,
                height: 84,
                borderRadius: "50%",
                background: "radial-gradient(circle at 35% 35%, #e8c877, #c19a3d 60%, #8a6d2b)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 2px 8px rgba(12,23,41,0.25)",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  border: "1.5px solid rgba(12,23,41,0.55)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#0c1729",
                  fontFamily: "var(--font-display)",
                  fontWeight: 800,
                  fontSize: 18,
                }}
              >
                JT
              </div>
            </div>

            <div style={{ textAlign: "right", minWidth: 170 }}>
              <p style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 24, color: "#0c1729", margin: "0 0 4px" }}>
                Austin Jackson
              </p>
              <div style={{ borderTop: "1px solid #0c1729", paddingTop: 4 }}>
                <p style={{ fontSize: 10, letterSpacing: "0.14em", color: "#5b6472", margin: 0, textTransform: "uppercase" }}>
                  Austin Jackson, Founder
                </p>
              </div>
            </div>
          </div>

          <p style={{ fontSize: 9, color: "#9aa3b2", margin: 0, letterSpacing: "0.08em" }}>
            CERTIFICATE NO. JTS-{String(cert.id).padStart(4, "0")} · JACKSON TAX SERVICE · AJACKSTAX.COM
          </p>
        </div>
      </div>

      <p className="cert-actions text-center text-sm text-muted mt-6">
        Tip: use Print / Save as PDF to download or print your certificate.
      </p>
    </div>
  );
}
