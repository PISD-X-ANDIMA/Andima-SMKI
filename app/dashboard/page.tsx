"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Account = { id: string; full_name: string | null; email: string | null; departement_id: string | null; is_active: boolean | null; created_at: string | null };
type Candidate = { id: string; full_name: string | null; email: string | null; employee_id: string | null; employee_code: string | null; department: string | null };
const IT_ID = "8113ab6f-d5cc-4c94-bbf6-e08047931fab";
const departments: Record<string, string> = {
  "6e116b24-22fe-4b8f-be7e-2159b99022bd": "Human Capital & Culture",
  [IT_ID]: "Information Technology",
  "1653db5f-2b64-418f-b28b-68cb7b9dae8e": "Finance, Accounting & Tax",
  "97ac5d35-5da2-4f5d-9d36-78500f403cc7": "Commercial & Customer Success",
};

export default function DashboardSmki() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) { router.replace("/login"); return; }
        const { data: profile, error: profileError } = await supabase.from("b2_register")
          .select("full_name, departement_id, is_active").eq("id", user.id).maybeSingle();
        if (profileError) throw new Error("Profil pengguna belum dapat diperiksa.");
        if (!profile || profile.departement_id !== IT_ID || profile.is_active === false) {
          throw new Error("Akses dashboard hanya tersedia untuk akun IT yang aktif.");
        }
        const [registered, accepted] = await Promise.all([
          supabase.from("b2_register").select("id, full_name, email, departement_id, is_active, created_at").order("created_at", { ascending: false }),
          supabase.from("d2_accepted_employees").select("*"),
        ]);
        if (registered.error || accepted.error) throw new Error("Data dashboard belum dapat dimuat.");
        if (!cancelled) {
          setName(profile.full_name || user.email || "Pengguna");
          setAccounts((registered.data ?? []) as Account[]);
          setCandidates((accepted.data ?? []) as Candidate[]);
        }
      } catch (failure) {
        if (!cancelled) setError(failure instanceof Error ? failure.message : "Dashboard belum dapat dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [router]);

  const visibleAccounts = useMemo(() => accounts.filter((account) => {
    const term = search.trim().toLocaleLowerCase("id-ID");
    return (!department || account.departement_id === department)
      && (!term || [account.full_name, account.email].some((value) => value?.toLocaleLowerCase("id-ID").includes(term)));
  }), [accounts, search, department]);

  if (loading) return <main className="p-8" aria-busy="true">Memuat dashboard SMKI...</main>;
  if (error) return <main className="p-8" role="alert">{error}</main>;

  return <main className="min-h-screen bg-slate-100 p-5 text-slate-900 md:p-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm font-semibold text-blue-700">ANDIMA SMKI</p><h1 className="text-2xl font-bold">Dashboard SMKI — Aktivasi Akun Karyawan</h1><p className="mt-1 text-sm">Selamat datang, {name}</p></div>
      <button type="button" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm" onClick={async () => { const { error: signOutError } = await supabase.auth.signOut(); if (signOutError) setError("Logout belum berhasil."); else router.replace("/login"); }}>Logout</button>
    </header>
    <section aria-label="Ringkasan dashboard" className="mb-6 grid gap-4 sm:grid-cols-3">
      <div className="rounded-xl bg-white p-5"><p className="text-sm text-slate-500">Total akun</p><p className="mt-2 text-3xl font-bold">{accounts.length}</p></div>
      <div className="rounded-xl bg-white p-5"><p className="text-sm text-slate-500">Akun aktif</p><p className="mt-2 text-3xl font-bold">{accounts.filter((account) => account.is_active !== false).length}</p></div>
      <div className="rounded-xl bg-white p-5"><p className="text-sm text-slate-500">Kandidat diterima</p><p className="mt-2 text-3xl font-bold">{candidates.length}</p></div>
    </section>
    <section className="rounded-xl bg-white p-5">
      <h2 className="text-lg font-bold">Riwayat Pembuatan Akun</h2>
      <div className="my-4 flex flex-wrap gap-3">
        <input aria-label="Cari nama atau email" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select aria-label="Filter departemen" value={department} onChange={(event) => setDepartment(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">Semua departemen</option>{Object.entries(departments).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b border-slate-200"><th className="p-3">Nama</th><th className="p-3">Email</th><th className="p-3">Departemen</th><th className="p-3">Status</th></tr></thead><tbody>{visibleAccounts.map((account) => <tr key={account.id} className="border-b border-slate-100"><td className="p-3">{account.full_name || "-"}</td><td className="p-3">{account.email || "-"}</td><td className="p-3">{departments[account.departement_id ?? ""] || "-"}</td><td className="p-3">{account.is_active === false ? "Nonaktif" : "Aktif"}</td></tr>)}</tbody></table></div>
      {visibleAccounts.length === 0 && <p className="p-3 text-sm text-slate-500">Tidak ada akun sesuai filter.</p>}
    </section>
  </main>;
}
