"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowRight, Building2, ShieldCheck, UserCheck } from "lucide-react";
import { Text } from "@/components/language";
import { canAccessSmki } from "@/lib/loginDestination";
import { supabase } from "@/lib/supabaseClient";
import { logoutWithActivity } from "@/query/activity";

/* PEMETAAN UUID JABATAN KE NAMA TAMPILAN (sesuai b2_register) */
const UUID_POSITION_MAP: Record<string, string> = {
  "4acac2d4-8441-4cd8-bcd3-cf3ce4ca0ee0": "Director",
  "446c8f5a-e923-4668-924d-75e28002fa03": "HR Manager",
  "265c9357-105c-437c-a244-6897122f17c1": "Information Technology",
  "8669bd7b-bad6-497e-8bbd-39039949224a": "Accounting Associate",
  "bc015ef6-0515-4875-a15d-0f38dbf3d2c3": "Sales Executive",
  "0ec333af-8737-413f-adab-841a3067e485": "Director",
  "48e90a83-86bd-4bd9-8b34-0fe7da11cc18": "Manager of Customer Success",
  "2f1901c6-0617-45ba-852f-9556ed957f21": "Field Agent",
  "8b14d133-0c6c-4867-a807-373cf462e5fe": "Manager of Accounting",
  "a8be934a-5d25-46cc-94c7-3be79e3ba035": "Cash Associate",
  "67a8e1ba-daa7-4230-9c82-8dfef7e8fd15": "Tax Manager",
  "44f4f4b2-edb9-46c8-933d-9c0dc0fd3646": "Tax Associate",
  "ba43f1eb-7e99-4a85-8471-9d3e54e526b9": "Sales Administration Associate",
  "7539f5e1-5729-423e-bd87-e15a51fae54c": "Billing",
  "7f6c629b-2300-4229-8c24-9df137c3cff2": "Associate Officer",
  "4b7c8e36-f133-4e2b-9b98-c1a1554d1545": "Cash Manager",
};

const getInitials = (name?: string) => {
  if (!name) return "US";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

type ModuleCard = {
  id: string;
  code: string;
  title: string;
  description: string;
  path: string;
  icon: ReactNode;
  bgLight: string;
  borderColor: string;
  accentColor: string;
  textColor: string;
};

// Sama seperti landing page PISD-B untuk akun IT: modul Human Resources dan IT.
const MODULES: ModuleCard[] = [
  {
    id: "hr",
    code: "Human Resources",
    title: "Human Capital & Management",
    description: "Pengelolaan data karyawan, absensi, struktur divisi, dan penggajian.",
    path: "/hrms/dashboard",
    icon: <UserCheck className="w-7 h-7 text-[#EF4444]" />,
    bgLight: "#FEF2F2",
    borderColor: "#FCA5A5",
    accentColor: "#EF4444",
    textColor: "#991B1B",
  },
  {
    id: "it",
    code: "IT",
    title: "Information Security Management",
    description: "Manajemen keamanan informasi, audit log aktivitas, dan keaktifan akun sistem.",
    path: "/smki/dashboard",
    icon: <ShieldCheck className="w-7 h-7 text-[#A855F7]" />,
    bgLight: "#FAF5FF",
    borderColor: "#E9D5FF",
    accentColor: "#A855F7",
    textColor: "#6B21A8",
  },
];

export default function LandingPageHub() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<{ fullName: string; positionName: string } | null>(null);

  // Sesi berakhir saat hari berganti, sama seperti dashboard SMKI.
  useEffect(() => {
    const getLocalDateString = () => {
      const now = new Date();
      return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    };
    const initialDate = getLocalDateString();
    const interval = setInterval(async () => {
      if (getLocalDateString() !== initialDate) {
        clearInterval(interval);
        await logoutWithActivity("Sesi berakhir karena hari berganti.");
        router.push("/login?reason=day_changed");
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [router]);

  useEffect(() => {
    const checkUserAccess = async () => {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        router.replace("/login");
        return;
      }

      const { data: user, error } = await supabase
        .from("b2_register")
        .select("full_name, position_id, departement_id, is_active")
        .eq("id", session.user.id)
        .maybeSingle();

      if (error || !user || user.is_active === false) {
        alert("Sesi tidak valid atau akun dinonaktifkan.");
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      // Akun di luar tim IT, termasuk akun MID, tidak boleh memakai SMKI.
      if (!canAccessSmki(user.position_id, user.departement_id)) {
        await supabase.auth.signOut();
        router.replace("/login?error=unauthorized");
        return;
      }

      setUserData({
        fullName: user.full_name || "Karyawan",
        positionName: UUID_POSITION_MAP[user.position_id] || "Employee",
      });
      setLoading(false);
    };

    checkUserAccess();
  }, [router]);

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#07111F] text-white font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
          <p className="text-sm font-medium text-slate-300"><Text>Memuat Halaman Pemilihan ANDIMA...</Text></p>
        </div>
      </div>
    );
  }

  return (
    <main className="relative flex min-h-screen w-full flex-col bg-[#07111F] text-slate-100 font-sans overflow-x-hidden">
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img
          src="https://images.unsplash.com/photo-1578575437130-527eed3abbec?q=80&w=1600&auto=format&fit=crop"
          alt="Cargo Logistics Background"
          className="h-full w-full object-cover object-right opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07111F] via-[#07111F]/90 to-[#07111F]/70" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07111F]/80 via-transparent to-[#07111F]" />
      </div>

      <header className="sticky top-0 z-50 flex w-full items-center justify-between border-b border-white/10 bg-[#0f2038]/90 px-6 py-3.5 backdrop-blur-md lg:px-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-transparent flex-shrink-0">
            <img
              src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Logo-ANDIMA-wzx4gpZx20EFE5IYcH3jqabixELIo3.png"
              alt="Logo ANDIMA"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="text-base font-extrabold tracking-wider text-white">PT. ANDIMA TRANSPORTINDO</h1>
        </div>

        <div className="flex items-center gap-5">
          <div className="hidden text-right sm:block">
            <div className="text-sm font-bold text-white">{userData?.fullName}</div>
            <div className="text-xs font-semibold text-blue-400">{userData?.positionName}</div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#3B6FF5] to-[#18C7C0] text-sm font-extrabold text-white shadow-[0_0_15px_rgba(59,111,245,0.4)] border border-white/20 select-none">
            {getInitials(userData?.fullName)}
          </div>
        </div>
      </header>

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-12 lg:px-12">
        <div className="w-full max-w-6xl">
          <div className="mb-10 text-center sm:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold text-blue-300 backdrop-blur-sm mb-3">
              <Building2 className="h-3.5 w-3.5" /> Enterprise Landing Page
            </span>
            <h2 className="text-3xl font-extrabold text-white sm:text-4xl tracking-tight">
              <Text>Selamat Datang,</Text> <span className="text-blue-400">{userData?.fullName}</span>
            </h2>
            <p className="mt-2 text-sm text-slate-300 max-w-2xl font-medium">
              <Text>Pilih modul divisi di bawah ini untuk masuk ke dashboard operasional Anda. Hak akses modul disesuaikan dengan posisi jabatan dan departemen Anda.</Text>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((module) => (
              <button
                key={module.id}
                type="button"
                id={`landing-module-${module.id}`}
                onClick={() => router.push(module.path)}
                style={{ backgroundColor: module.bgLight, borderColor: module.borderColor }}
                className="group relative flex flex-col justify-between rounded-2xl border p-6 text-left shadow-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl cursor-pointer overflow-hidden"
              >
                <div className="w-full">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/80 shadow-sm backdrop-blur-xs">
                      {module.icon}
                    </div>
                    <span
                      style={{ color: module.textColor, backgroundColor: `${module.accentColor}20` }}
                      className="rounded-lg px-2.5 py-1 text-xs font-extrabold tracking-wider"
                    >
                      {module.code}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    {module.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 font-medium">
                    <Text>{module.description}</Text>
                  </p>
                </div>

                <div className="mt-6 flex w-full items-center justify-between border-t border-slate-200/60 pt-4">
                  <span className="text-xs font-bold text-slate-700"><Text>Masuk Modul</Text></span>
                  <div
                    style={{ backgroundColor: module.accentColor }}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-white shadow-md transition-transform duration-300 group-hover:translate-x-1"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
