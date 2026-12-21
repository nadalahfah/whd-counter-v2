import { supabase, supabaseAdmin } from './supabase';

export async function authenticateUser(
  authorization: string | undefined,
) {
  try {
    if (!authorization || !authorization.startsWith('Bearer ')) {
      return {
        success: false as const,
        message: 'Token tidak ditemukan',
      };
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return {
        success: false as const,
        message: 'Token tidak valid',
      };
    }

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      return {
        success: false as const,
        message: 'Session tidak valid atau sudah kedaluwarsa',
      };
    }

    // Profil dibaca dengan hak server (supabaseAdmin), bukan dengan sesi
    // pengguna lain yang kebetulan tersimpan di client biasa. Dengan begitu
    // hasilnya selalu benar untuk siapa pun yang tokennya sedang diperiksa.
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('name, role, is_active')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return {
        success: false as const,
        message: 'Profil pengguna tidak ditemukan',
      };
    }

    if (!profile.is_active) {
      return {
        success: false as const,
        message: 'Akun sudah dinonaktifkan',
      };
    }

    if (!['ADMIN', 'KARYAWAN'].includes(profile.role)) {
      return {
        success: false as const,
        message: 'Role pengguna tidak valid',
      };
    }

    return {
      success: true as const,
      user: {
        id: user.id,
        name: profile.name,
        email: user.email,
        role: profile.role,
      },
    };
  } catch (error) {
    console.error('Authentication error:', error);

    return {
      success: false as const,
      message: 'Terjadi kesalahan saat memverifikasi pengguna',
    };
  }
}

export function authorizeAdmin(role: string) {
  return role === 'ADMIN';
}