"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, berandaUntuk } from "@/lib/auth";
import { alamatDimatikan, alamatTambahan } from "@/lib/menu";
import type { Role, RoleOrPending } from "@/types";

/**
 * Beranda tujuan bila halaman ditolak. Kalau beranda bawaan perannya
 * sendiri dimatikan lewat Hak akses (mis. Absen tim untuk mandor),
 * pindah ke /beranda supaya tidak berputar di halaman yang sama.
 */
function tujuanPulang(role: RoleOrPending | null, aksesMati?: string[]): string {
  const t = berandaUntuk(role);
  return alamatDimatikan(t, aksesMati) ? "/beranda" : t;
}

/**
 * Pagar halaman di sisi tampilan. Ini HANYA untuk kenyamanan pengguna.
 * Keamanan sebenarnya ada di Firestore Security Rules.
 */
export default function Guard({
  izinkan,
  children,
}: {
  izinkan: Role[];
  children: React.ReactNode;
}) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || "";

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    const role = profile?.role ?? null;
    const aktif = profile?.status === "ACTIVE";
    // Halaman di luar peran yang dibuka lewat jabatan / tambahan modul
    if (aktif && role && role !== "PENDING" && alamatTambahan(pathname, profile)) return;
    if (!aktif || !role || role === "PENDING" || !izinkan.includes(role)) {
      router.replace(tujuanPulang(aktif ? role : "PENDING", profile?.aksesMati));
      return;
    }
    // Menu halaman ini dimatikan untuk orang ini lewat Hak akses
    if (alamatDimatikan(pathname, profile?.aksesMati)) {
      router.replace(tujuanPulang(role, profile?.aksesMati));
    }
  }, [loading, user, profile, izinkan, router, pathname]);

  if (loading || !profile) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-muted">Memuat…</p>
      </div>
    );
  }

  const role = profile.role;
  if (profile.status === "ACTIVE" && role !== "PENDING" && alamatTambahan(pathname, profile)) return <>{children}</>;
  if (profile.status !== "ACTIVE" || role === "PENDING" || !izinkan.includes(role)) {
    return null;
  }
  if (alamatDimatikan(pathname, profile.aksesMati)) return null;

  return <>{children}</>;
}
