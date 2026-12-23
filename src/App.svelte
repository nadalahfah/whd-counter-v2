<script lang="ts">
import whdLogo from './assets/whd-logo.jpeg';
import Login from './login.svelte';

type Transaction = {
  id: number;
  date: string;
  product: string;
  type: string;
  amount: string;
  status: string;
  paymentMethod: string;
  notes: string;
};
type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
};

type ModalType = 'add' | 'edit' | 'detail' | 'delete' | 'correction' | null;
type LoginUser = {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'KARYAWAN';
};

let isAuthenticated = $state(false);
let currentUser = $state<LoginUser | null>(null);
let accessToken = $state('');
let transactionsLoading = $state(false);

async function loadTransactions(token: string, silent = false) {
  if (!silent) transactionsLoading = true;

  try {
    const response = await fetch('/api/transactions', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil transaksi');
    }

    transactions = result.data.map((item: any) => ({
      id: item.id,
      date: new Date(item.createdAt).toLocaleDateString('en-GB'),
      product: item.product,
      type: item.type,
      amount: `Rp ${Number(item.amount).toLocaleString('id-ID')}`,
      status: item.status,
      paymentMethod: item.paymentMethod || '',
      notes: item.notes || ''
    }));

  } catch (error) {
    console.error('Gagal mengambil transaksi:', error);
    if (!silent) alert('Gagal mengambil data transaksi dari server.');
  } finally {
    transactionsLoading = false;
  }
}

type ReportSummary = {
  totalTransactions: number;
  completedTransactions: number;
  pendingTransactions: number;
  totalIncome: number;
  categories: Record<string, number>;
};

let reportSummary = $state<ReportSummary | null>(null);
let reportSummaryLoading = $state(false);

async function loadReportSummary(token: string, silent = false) {
  if (!silent) reportSummaryLoading = true;

  try {
    const response = await fetch('/api/reports/summary', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil ringkasan');
    }

    reportSummary = result.data;
  } catch (error) {
    console.error('Gagal mengambil ringkasan Dashboard:', error);
    if (!silent) reportSummary = null;
  } finally {
    reportSummaryLoading = false;
  }
}

function handleLogin(user: LoginUser, token: string) {
  currentUser = user;
  accessToken = token;
  userRole = user.role;
  employeeName = user.name;
  employeeEmail = user.email;
  isAuthenticated = true;
  activePage = 'Dashboard';

  loadProfile(token, true);
  loadTransactions(token);
  loadBalances(token);
  loadPhysicalStocks(token);
  loadVoucherStocks(token);
  loadNotifications(token, true);
  loadCorrections(token, true);

  if (user.role === 'ADMIN') {
    loadReportSummary(token);
    loadUsers(token);
  }
}

// Mengambil profil terbaru. Jika token sudah tidak berlaku atau akun
// dinonaktifkan Admin, pengguna otomatis keluar.
async function loadProfile(token: string, silent = false) {
  try {
    const response = await fetch('/api/profile/me', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (response.status === 401 || response.status === 403) {
      if (isAuthenticated) {
        handleLogout();
        alert('Sesi berakhir atau akun dinonaktifkan. Silakan login kembali.');
      }
      return;
    }

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil profil');
    }

    employeeName = result.data.name;
    employeeEmail = result.data.email;
    employeeCode = currentUser
      ? `EMP-${currentUser.id.slice(0, 6).toUpperCase()}`
      : '-';
    employeeJoined = result.data.createdAt
      ? new Date(result.data.createdAt).toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'long',
          year: 'numeric'
        })
      : '-';

    if (currentUser) {
      currentUser = { ...currentUser, name: result.data.name };
    }
  } catch (error) {
    console.error('Gagal mengambil profil:', error);
    if (!silent) alert('Gagal mengambil data profil.');
  }
}

// Pembaruan data otomatis supaya perubahan Admin dan Karyawan saling terlihat
const REFRESH_INTERVAL_MS = 20000;
let refreshing = false;

async function refreshAll(): Promise<void> {
  if (!accessToken || !currentUser || refreshing) return;

  refreshing = true;
  const token = accessToken;
  const admin = currentUser.role === 'ADMIN';

  try {
    await Promise.allSettled([
      loadProfile(token, true),
      loadTransactions(token, true),
      loadBalances(token, true),
      loadVoucherStocks(token, true),
      loadPhysicalStocks(token, true),
      loadNotifications(token, true),
      loadCorrections(token, true),
      ...(admin
        ? [loadReportSummary(token, true), loadUsers(token, true)]
        : [])
    ]);
  } finally {
    refreshing = false;
  }
}

$effect(() => {
  if (!isAuthenticated) return;

  const timer = setInterval(() => {
    if (!document.hidden) void refreshAll();
  }, REFRESH_INTERVAL_MS);

  const onVisible = () => {
    if (!document.hidden) void refreshAll();
  };

  document.addEventListener('visibilitychange', onVisible);

  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
});

function handleLogout() {
  isAuthenticated = false;
  currentUser = null;
  accessToken = '';
  transactions = [];
  bankAccounts = [];
  balanceHistory = [];
  users = [];
  serverNotifications = [];
  readSystemAlertIds = [];
  corrections = [];
}

let activePage = $state('Dashboard');
let userRole = $state('ADMIN'); // 'ADMIN' atau 'KARYAWAN' - edit/hapus hanya untuk Admin
let showProfileModal = $state(false);
let employeeName = $state('Karyawan WHD');
let employeeEmail = $state('karyawan@whdcounter.com');
let employeeCode = $state('-');
let employeeJoined = $state('-');
let profileNameDraft = $state('');
let profileSaving = $state(false);

function openProfileModal(): void {
  profileNameDraft = employeeName;
  showProfileModal = true;
}

async function saveProfile(): Promise<void> {
  if (profileSaving) return;

  const name = profileNameDraft.trim();

  if (!name) {
    alert('Nama tidak boleh kosong!');
    return;
  }

  if (name.length > 100) {
    alert('Nama maksimal 100 karakter.');
    return;
  }

  profileSaving = true;

  try {
    const response = await fetch('/api/profile/me', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({ name })
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal memperbarui profil');
    }

    employeeName = result.data.name;

    if (currentUser) {
      currentUser = { ...currentUser, name: result.data.name };
    }

    showProfileModal = false;
    alert('Profil berhasil diperbarui!');
  } catch (error) {
    console.error('Gagal memperbarui profil:', error);
    alert(error instanceof Error ? error.message : 'Gagal memperbarui profil.');
  } finally {
    profileSaving = false;
  }
}
const menus = $derived(
  userRole === 'ADMIN'
    ? [
        { name: 'Dashboard', icon: '▦' },
        { name: 'Transaksi', icon: '▤' },
        { name: 'Stok', icon: '⬡' },
        { name: 'Notifikasi', icon: '♧' },
        { name: 'Laporan', icon: '▥' },
        { name: 'Pengguna', icon: '♙' }
      ]
    : [
        { name: 'Dashboard', icon: '▦' },
        { name: 'Transaksi', icon: '▤' },
        { name: 'Stok', icon: '⬡' },
        { name: 'Notifikasi', icon: '♧' },
        { name: 'Profil', icon: '♙' }
      ]
);




type BankAccount = {
  id: number;
  bankName: string;
  accountNumber: string | null;
  balance: number;
};

type BalanceMovement = {
  id: number;
  bankAccountId: number;
  bankName: string;
  type: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string | null;
  createdAt: string | null;
};

let bankAccounts = $state<BankAccount[]>([]);
let balanceHistory = $state<BalanceMovement[]>([]);

async function loadBalances(token: string, silent = false) {
  try {
    const response = await fetch('/api/balances', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil saldo');
    }

    bankAccounts = result.data;
  } catch (error) {
    console.error('Gagal mengambil saldo:', error);
    if (!silent) alert('Gagal mengambil data saldo rekening.');
    return;
  }

  await loadBalanceHistory(token, bankAccounts, silent);
}

async function loadBalanceHistory(
  token: string,
  accounts: BankAccount[],
  silent = false
) {
  try {
    const results = await Promise.all(
      accounts.map(async (account) => {
        const response = await fetch(`/api/balances/${account.id}/history`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const result = await response.json();

        if (!response.ok || result.status !== 'success') {
          throw new Error(result.message || 'Gagal mengambil riwayat saldo');
        }

        return (result.data as Omit<BalanceMovement, 'bankName'>[]).map(
          (item) => ({ ...item, bankName: account.bankName })
        );
      })
    );

    // Terbaru di atas. Jika waktunya sama, id yang lebih besar dianggap lebih baru.
    balanceHistory = results.flat().sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA || b.id - a.id;
    });
  } catch (error) {
    console.error('Gagal mengambil riwayat saldo:', error);
    if (!silent) alert('Gagal mengambil riwayat pergerakan saldo.');
  }
}

function isMovementIn(item: BalanceMovement): boolean {
  if (item.type === 'TRANSACTION') return false;
  if (item.type === 'ADJUSTMENT') return item.balanceAfter > item.balanceBefore;
  return true;
}

function movementTypeLabel(type: string): string {
  switch (type) {
    case 'TOP_UP':
      return 'Tambah modal';
    case 'TRANSACTION':
      return 'Transaksi';
    case 'REVERSAL':
      return 'Pembalikan transaksi';
    case 'ADJUSTMENT':
      return 'Koreksi saldo';
    default:
      return type;
  }
}

function formatMovementDate(value: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}
async function loadPhysicalStocks(token: string, silent = false) {
  try {
    const response = await fetch('/api/physical-stocks', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil stok barang');
    }

    physicalStocks = result.data;
  } catch (error) {
    console.error('Gagal mengambil stok barang:', error);
    if (!silent) alert('Gagal mengambil data stok barang fisik.');
  }
}
async function loadVoucherStocks(token: string, silent = false) {
  try {
    const response = await fetch('/api/vouchers', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil stok voucher');
    }

    voucherStocks = result.data;
  } catch (error) {
    console.error('Gagal mengambil stok voucher:', error);
    if (!silent) alert('Gagal mengambil data stok voucher.');
  }
}

type Notification = {
  id: string;
  title?: string;
  message: string;
  time: string;
  type: string;
  category: string;
  read: boolean;
};

// Bentuk data dari backend: GET /notifications
type ServerNotification = {
  id: number;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string | null;
};

const LOW_BALANCE_LIMIT = 100000;
const EXPIRY_WARNING_DAYS = 3;

let serverNotifications = $state<ServerNotification[]>([]);
let readSystemAlertIds = $state<string[]>([]);

function formatNotificationTime(value: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Peringatan sistem dihitung dari data nyata (saldo rekening dan voucher)
let systemAlerts = $derived.by<Notification[]>(() => {
  const list: Notification[] = [];

  for (const account of bankAccounts) {
    if (account.balance < LOW_BALANCE_LIMIT) {
      const id = `sys-balance-${account.id}`;

      list.push({
        id,
        message: `Saldo ${account.bankName} tinggal Rp ${account.balance.toLocaleString('id-ID')}`,
        time: 'Saat ini',
        type: 'danger',
        category: 'Low Balance',
        read: readSystemAlertIds.includes(id)
      });
    }
  }

  const now = Date.now();

  for (const voucher of voucherStocks) {
    if (!voucher.expiryDate || voucher.quantity <= 0) continue;

    const daysLeft = Math.ceil(
      (new Date(voucher.expiryDate).getTime() - now) / 86400000
    );

    if (daysLeft > EXPIRY_WARNING_DAYS) continue;

    const id = `sys-expiry-${voucher.id}`;
    const when =
      daysLeft < 0
        ? 'sudah kedaluwarsa'
        : daysLeft === 0
          ? 'kedaluwarsa hari ini'
          : `akan kedaluwarsa dalam ${daysLeft} hari`;

    list.push({
      id,
      message: `Voucher ${voucher.productName} ${when}`,
      time: 'Saat ini',
      type: daysLeft <= 0 ? 'danger' : 'warning',
      category: 'Expiry Alert',
      read: readSystemAlertIds.includes(id)
    });
  }

  return list;
});

let serverAlerts = $derived.by<Notification[]>(() =>
  serverNotifications.map((item) => ({
    id: `srv-${item.id}`,
    title: item.title,
    message: item.message,
    time: formatNotificationTime(item.createdAt),
    type: 'info',
    category: item.title.toLowerCase().includes('koreksi')
      ? 'Pengajuan Koreksi'
      : 'Info',
    read: item.isRead
  }))
);

let alerts = $derived([...systemAlerts, ...serverAlerts]);

async function loadNotifications(token: string, silent = false) {
  try {
    const response = await fetch('/api/notifications', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil notifikasi');
    }

    serverNotifications = result.data;
  } catch (error) {
    console.error('Gagal mengambil notifikasi:', error);
    if (!silent) alert('Gagal mengambil notifikasi.');
  }
}

let reportPeriod = $state('Hari Ini');
let customStartDate = $state('');
let customEndDate = $state('');
let filteredReportTransactions = $derived.by(() => {
  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  return transactions.filter((item) => {
    if (item.status !== 'Selesai') return false;

    const [day, month, year] = item.date.split('/').map(Number);
    const transactionDate = new Date(year, month - 1, day);

    if (reportPeriod === 'Hari Ini') {
      return transactionDate.getTime() === startOfToday.getTime();
    }

    if (reportPeriod === 'Minggu Ini') {
      const startOfWeek = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() - startOfToday.getDay());

      return transactionDate >= startOfWeek && transactionDate <= today;
    }

    if (reportPeriod === 'Bulan Ini') {
      return (
        transactionDate.getMonth() === today.getMonth() &&
        transactionDate.getFullYear() === today.getFullYear()
      );
    }

    if (reportPeriod === 'Custom') {
      if (!customStartDate || !customEndDate) return false;

      const start = new Date(customStartDate + 'T00:00:00');
      const end = new Date(customEndDate + 'T23:59:59');

      return transactionDate >= start && transactionDate <= end;
    }

    return true;
  });
});

let totalPemasukan = $derived(
  filteredReportTransactions.reduce(
    (total, item) =>
      total + Number(item.amount.replace(/[^0-9]/g, '')),
    0
  )
);

let totalTransaksi = $derived(
  filteredReportTransactions.length
);



 
const stats = $derived([
  {
    title: 'Pemasukan',
    value: reportSummaryLoading
      ? 'Memuat...'
      : reportSummary
        ? formatCurrency(String(reportSummary.totalIncome))
        : 'Tidak tersedia',
    change: 'Total pemasukan selesai',
    icon: '▣'
  },
  {
    title: 'Transaksi',
    value: reportSummaryLoading
      ? 'Memuat...'
      : reportSummary
        ? String(reportSummary.totalTransactions)
        : 'Tidak tersedia',
    change: reportSummary
      ? `${reportSummary.completedTransactions} selesai`
      : 'Data transaksi',
    icon: '▤'
  },
  {
    title: 'Persediaan',
    value: '3 Jenis',
    change: 'Perlu perhatian',
    icon: '⬡'
  },
  {
    title: 'Notifikasi',
    value: String(alerts.filter(alert => !alert.read).length),
    change: 'Belum dibaca',
    icon: '♧'
  }
]);
let activeNotificationFilter = $state('Semua');

let filteredAlerts = $derived(
  activeNotificationFilter === 'Semua'
    ? alerts
    : alerts.filter(
        (alert) => alert.category === activeNotificationFilter
      )
);
// Data dari backend: GET /corrections
type Correction = {
  id: number;
  transactionId: number;
  reason: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak' | 'Digunakan';
  createdAt: string | null;
  reviewedAt: string | null;
  usedAt: string | null;
  requesterId: string;
  requesterName: string;
  transactionProduct: string;
  transactionType: string;
  transactionAmount: number;
};

let corrections = $state<Correction[]>([]);
let correctionReason = $state('');
let correctionSending = $state(false);
let correctionBusyId = $state<number | null>(null);

// Pengajuan terbaru untuk satu transaksi (daftar dari backend sudah terurut terbaru)
function correctionFor(transactionId: number): Correction | undefined {
  return corrections.find((item) => item.transactionId === transactionId);
}

async function loadCorrections(token: string, silent = false) {
  try {
    const response = await fetch('/api/corrections', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil pengajuan koreksi');
    }

    corrections = result.data;
  } catch (error) {
    console.error('Gagal mengambil pengajuan koreksi:', error);
    if (!silent) alert('Gagal mengambil pengajuan koreksi.');
  }
}
let transactions = $state<Transaction[]>([]);
let users = $state<User[]>([]);
let showUserModal = $state(false);
let editingUserId = $state<string | null>(null);
let userSaving = $state(false);

let newUser = $state({
  name: '',
  email: '',
  password: '',
  role: 'Karyawan',
  status: 'Aktif'
});

// Data dari backend: { id, name, email, role: 'ADMIN' | 'KARYAWAN', isActive }
type ApiProfile = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
};

function mapProfile(profile: ApiProfile): User {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    role: profile.role === 'ADMIN' ? 'Admin' : 'Karyawan',
    status: profile.isActive ? 'Aktif' : 'Nonaktif'
  };
}

async function loadUsers(token: string, silent = false) {
  try {
    const response = await fetch('/api/users', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengambil daftar pengguna');
    }

    users = (result.data as ApiProfile[]).map(mapProfile);
  } catch (error) {
    console.error('Gagal mengambil daftar pengguna:', error);
    if (!silent) alert('Gagal mengambil daftar pengguna.');
  }
}

function emptyUserForm() {
  return {
    name: '',
    email: '',
    password: '',
    role: 'Karyawan',
    status: 'Aktif'
  };
}

function editUser(user: User): void {
  editingUserId = user.id;

  newUser = {
    name: user.name,
    email: user.email,
    password: '',
    role: user.role,
    status: user.status
  };

  showUserModal = true;
}

function resetUserForm(): void {
  newUser = emptyUserForm();
  editingUserId = null;
  showUserModal = false;
}

// "Hapus" = menonaktifkan akun Karyawan (riwayat transaksi tetap tersimpan)
async function deleteUser(id: string): Promise<void> {
  const confirmed = confirm(
    'Nonaktifkan akun ini? Pengguna tidak bisa login lagi, tetapi riwayat transaksinya tetap tersimpan.'
  );

  if (!confirmed) return;

  try {
    const response = await fetch(`/api/users/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menonaktifkan akun');
    }

    await loadUsers(accessToken);
  } catch (error) {
    console.error('Gagal menonaktifkan akun:', error);
    alert(error instanceof Error ? error.message : 'Gagal menonaktifkan akun.');
  }
}

async function addUser(): Promise<void> {
  if (userSaving) return;

  const name = newUser.name.trim();
  const email = newUser.email.trim().toLowerCase();

  if (!name || !email) {
    alert('Nama dan email wajib diisi.');
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    alert('Format email tidak valid.');
    return;
  }

  if (editingUserId === null && newUser.password.length < 6) {
    alert('Password minimal 6 karakter.');
    return;
  }

  userSaving = true;

  try {
    const response =
      editingUserId !== null
        ? await fetch(`/api/users/${editingUserId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              name,
              email,
              isActive: newUser.status === 'Aktif'
            })
          })
        : await fetch('/api/users', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              name,
              email,
              password: newUser.password
            })
          });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menyimpan pengguna');
    }

    resetUserForm();
    await loadUsers(accessToken);
  } catch (error) {
    console.error('Gagal menyimpan pengguna:', error);
    alert(error instanceof Error ? error.message : 'Gagal menyimpan pengguna.');
  } finally {
    userSaving = false;
  }
}
let monthlyRevenue = $derived.by(() => {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  const totals = Array(12).fill(0);
  const currentYear = new Date().getFullYear();

  transactions
    .filter((item) => item.status === 'Selesai')
    .forEach((item) => {
      const [day, month, year] = item.date.split('/').map(Number);

      if (year === currentYear) {
        totals[month - 1] += Number(
          item.amount.replace(/[^0-9]/g, '')
        );
      }
    });

  return months.map((month, index) => ({
    month,
    total: totals[index]
  }));
});

let bestSellingProducts = $derived.by(() => {
  const productCounts: Record<string, number> = {};

  transactions
    .filter((item) => item.status === 'Selesai')
    .forEach((item) => {
      productCounts[item.product] =
        (productCounts[item.product] || 0) + 1;
    });

  return Object.entries(productCounts)
    .map(([product, total]) => ({ product, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
});
let nextId = $state(5);

const chartData = [
  { day: '27/11', income: 55, expense: 35 },
  { day: '28/11', income: 75, expense: 45 },
  { day: '29/11', income: 90, expense: 35 },
  { day: '30/11', income: 70, expense: 48 },
  { day: '01/12', income: 100, expense: 65 },
  { day: '02/12', income: 85, expense: 55 },
  { day: '03/12', income: 95, expense: 45 }
];

const descriptions: Record<string, string> = {
  Transaksi: 'Lihat dan kelola seluruh transaksi konter.',
  Stok: 'Kelola persediaan saldo digital, voucher, dan barang fisik.',
  Notifikasi: 'Pantau peringatan dan informasi penting.',
  Laporan: 'Pantau laporan transaksi dan arus kas.',
  Pengguna: 'Kelola akun Admin dan Karyawan.'
};

const transactionTypes = ['Semua Jenis', 'Pulsa', 'Kuota', 'Voucher', 'Top Up', 'Transfer', 'Fisik'] as const;

// Transaksi state
let searchQuery = $state('');
let filterType = $state<typeof transactionTypes[number]>('Semua Jenis');
let activeModal = $state<ModalType>(null);
let editingTransaction = $state<Transaction | null>(null);
let viewingTransaction = $state<Transaction | null>(null);
let deletingTransactionId = $state<number | null>(null);

// Form state for add/edit
let formDate = $state('');
let formProduct = $state('');
let formStockProductId = $state<number | null>(null);
let formStockQuantity = $state('1');

type PhysicalStock = {
  id: number;
  productName: string;
  category: string | null;
  quantity: number;
  purchasePrice: number;
  sellingPrice: number;
};

type Voucher = {
  id: number;
  name: string;
  quantity: number;
};


let formType = $state('Pulsa');
let formAmount = $state('');
let formStatus = $state('Selesai');
let formPaymentMethod = $state('Tunai');
let formNotes = $state('');

let filteredTx = $derived.by(() => {
  return transactions.filter((tx: Transaction) => {
    const matchesSearch =
      tx.product.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.amount.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesFilter =
      filterType === 'Semua Jenis' || tx.type === filterType;

    return matchesSearch && matchesFilter;
  });
});


function openTopUpModal(): void {
  topUpProvider = bankAccounts[0]?.bankName ?? 'BRI';
  topUpAmount = '';
  showTopUpModal = true;
}

async function saveTopUp(): Promise<void> {
  if (topUpSaving) return;

  const amount = Number(topUpAmount);

  if (!topUpAmount || !Number.isInteger(amount) || amount <= 0) {
    alert('Nominal modal harus berupa bilangan bulat lebih dari 0.');
    return;
  }

  const account = bankAccounts.find((item) => item.bankName === topUpProvider);

  if (!account) {
    alert(`Rekening ${topUpProvider} tidak ditemukan.`);
    return;
  }

  topUpSaving = true;

  try {
    const response = await fetch(`/api/balances/${account.id}/topup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        amount,
        description: 'Penambahan modal'
      })
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menambah modal');
    }

    showTopUpModal = false;
    await loadBalances(accessToken);
  } catch (error) {
    console.error('Gagal menambah modal:', error);
    alert(error instanceof Error ? error.message : 'Gagal menambah modal rekening.');
  } finally {
    topUpSaving = false;
  }
}

function openAdjustModal(accountId: number): void {
  adjustAccountId = accountId;
  adjustAmount = '';
  adjustReason = '';
  showAdjustModal = true;
}

async function saveAdjust(): Promise<void> {
  if (adjustSaving || adjustAccountId === null) return;

  const amount = Number(adjustAmount);
  const reason = adjustReason.trim();

  if (!adjustAmount || !Number.isInteger(amount) || amount === 0) {
    alert('Nominal koreksi harus berupa bilangan bulat dan tidak boleh 0.');
    return;
  }

  if (reason.length < 3) {
    alert('Alasan koreksi minimal 3 huruf.');
    return;
  }

  adjustSaving = true;

  try {
    const response = await fetch(`/api/balances/${adjustAccountId}/adjust`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({ amount, reason })
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal melakukan koreksi saldo');
    }

    showAdjustModal = false;
    adjustAccountId = null;
    await loadBalances(accessToken);
  } catch (error) {
    console.error('Gagal melakukan koreksi saldo:', error);
    alert(error instanceof Error ? error.message : 'Gagal melakukan koreksi saldo.');
  } finally {
    adjustSaving = false;
  }
}
function openAddModal(): void {
  formDate = new Date().toISOString().split('T')[0];
  formProduct = '';
  formType = 'Pulsa';
  formAmount = '';
  formStatus = 'Selesai';
  formPaymentMethod = 'Tunai';
  formNotes = '';
  editingTransaction = null;
  activeModal = 'add';
}

function openEditModal(tx: Transaction): void {
  editingTransaction = { ...tx };
  formDate = tx.date;
  formProduct = tx.product;
  formType = tx.type;
  formAmount = tx.amount.replace('Rp ', '').replace(/\./g, '');
  formStatus = tx.status;
  formPaymentMethod = tx.paymentMethod;
  formNotes = tx.notes || '';
  activeModal = 'edit';
}

function openDetailModal(tx: Transaction): void {
  viewingTransaction = { ...tx };
  activeModal = 'detail';
}
function openCorrectionModal(): void {
  correctionReason = '';
  activeModal = 'correction';
}
async function saveCorrection(): Promise<void> {
  if (!viewingTransaction || correctionSending) return;

  const reason = correctionReason.trim();

  if (reason.length < 10) {
    alert('Alasan koreksi minimal 10 huruf.');
    return;
  }

  correctionSending = true;

  try {
    const response = await fetch('/api/corrections', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        transactionId: viewingTransaction.id,
        reason
      })
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal mengirim pengajuan koreksi');
    }

    await loadCorrections(accessToken, true);
    closeModal();
    alert('Pengajuan koreksi berhasil dikirim ke Admin!');
  } catch (error) {
    console.error('Gagal mengirim pengajuan koreksi:', error);
    alert(
      error instanceof Error
        ? error.message
        : 'Gagal mengirim pengajuan koreksi.'
    );
  } finally {
    correctionSending = false;
  }
}

async function reviewCorrection(
  id: number,
  decision: 'approve' | 'reject'
): Promise<void> {
  if (correctionBusyId !== null) return;

  correctionBusyId = id;

  try {
    const response = await fetch(`/api/corrections/${id}/${decision}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal memproses pengajuan');
    }
  } catch (error) {
    console.error('Gagal memproses pengajuan:', error);
    alert(
      error instanceof Error ? error.message : 'Gagal memproses pengajuan.'
    );
  } finally {
    correctionBusyId = null;
    await loadCorrections(accessToken, true);
  }
}

function approveCorrection(id: number): Promise<void> {
  return reviewCorrection(id, 'approve');
}

function rejectCorrection(id: number): Promise<void> {
  return reviewCorrection(id, 'reject');
}
function openDeleteModal(id: number): void {
  deletingTransactionId = id;
  activeModal = 'delete';
}

function closeModal(): void {
  activeModal = null;
  editingTransaction = null;
  viewingTransaction = null;
  deletingTransactionId = null;

  formProduct = '';
  formStockProductId = null;
  formStockQuantity = '1';
  formAmount = '';
  formNotes = '';
}


async function saveTransaction(): Promise<void> {
  if (!formProduct.trim() || !formAmount || !formDate) {
    alert('Lengkapi data transaksi terlebih dahulu.');
    return;
  }

  if (
    (formType === 'Fisik' || formType === 'Voucher') &&
    !formStockProductId
  ) {
    alert(
      formType === 'Voucher'
        ? 'Pilih stok voucher terlebih dahulu.'
        : 'Pilih barang fisik terlebih dahulu.'
    );
    return;
  }

  if (
    (formType === 'Fisik' || formType === 'Voucher') &&
    (!formStockQuantity || Number(formStockQuantity) < 1)
  ) {
    alert('Jumlah stok harus minimal 1.');
    return;
  }

  const currentEditing = editingTransaction;

  const url = currentEditing
    ? `/api/transactions/${currentEditing.id}`
    : '/api/transactions';

  const method = currentEditing ? 'PUT' : 'POST';

  try {
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        product: formProduct.trim(),
        type: formType,
        amount: Number(formAmount.replace(/\D/g, '')),
        status: formStatus,
        paymentMethod: formPaymentMethod,
        notes: formNotes,

        stockProductId:
          formType === 'Fisik' || formType === 'Voucher'
            ? Number(formStockProductId)
            : undefined,

        stockQuantity:
          formType === 'Fisik' || formType === 'Voucher'
            ? Number(formStockQuantity)
            : undefined
      })
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menyimpan transaksi');
    }

    await loadTransactions(accessToken);
    await loadBalances(accessToken);
    await loadPhysicalStocks(accessToken);
    await loadVoucherStocks(accessToken);
    await loadCorrections(accessToken, true);

    closeModal();

  } catch (error) {
    console.error('Gagal menyimpan transaksi:', error);
    alert(
      error instanceof Error
        ? error.message
        : 'Terjadi kesalahan saat menyimpan transaksi'
    );
  }
}


async function confirmDelete(): Promise<void> {
  if (deletingTransactionId === null) return;

  try {
    const response = await fetch(
      `/api/transactions/${deletingTransactionId}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menghapus transaksi');
    }

    await loadTransactions(accessToken);
    closeModal();

  } catch (error) {
    console.error('Gagal menghapus transaksi:', error);
    alert(
      error instanceof Error
        ? error.message
        : 'Terjadi kesalahan saat menghapus transaksi'
    );
  }
}

function formatCurrency(val: string): string {
  return 'Rp ' + val.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

let isAdmin = $derived(userRole === 'ADMIN');
$effect(() => {
  console.log('ROLE:', userRole);
  console.log('IS ADMIN:', isAdmin);
});
// STOK STATE
let activeStockTab = $state('Saldo Digital');
let showTopUpModal = $state(false);
let topUpProvider = $state('BRI');
let topUpAmount = $state('');
let topUpSaving = $state(false);

let showAdjustModal = $state(false);
let adjustAccountId = $state<number | null>(null);
let adjustAmount = $state('');
let adjustReason = $state('');
let adjustSaving = $state(false);
let adjustAccount = $derived(
  bankAccounts.find((item) => item.id === adjustAccountId) ?? null
);


type VoucherStock = {
  id: number;
  productName: string;
  provider: string;
  quota: string | null;
  quantity: number;
  price: number;
  expiryDate: string | null;
};

let voucherStocks = $state<VoucherStock[]>([]);
let showVoucherModal = $state(false);
let voucherName = $state('');
let voucherProvider = $state('');
let voucherQuota = $state('');
let voucherQuantity = $state('');
let voucherPrice = $state('');
let voucherExpiry = $state('');
let editingVoucherId = $state<number | null>(null);

function openVoucherModal(): void {
  voucherName = '';
  voucherProvider = '';
  voucherQuota = '';
  voucherQuantity = '';
  voucherPrice = '';
  voucherExpiry = '';
  editingVoucherId = null;
  showVoucherModal = true;
}

function openEditVoucherModal(id: number): void {
  const item = voucherStocks.find(voucher => voucher.id === id);
  if (!item) return;

  editingVoucherId = item.id;
  voucherName = item.productName;
  voucherProvider = item.provider;
  voucherQuota = item.quota ?? '';
  voucherQuantity = String(item.quantity);
  voucherPrice = String(item.price);
  voucherExpiry = item.expiryDate
    ? item.expiryDate.slice(0, 10)
    : '';

  showVoucherModal = true;
}

async function saveVoucherStock(): Promise<void> {
  if (
    !voucherName.trim() ||
    !voucherProvider.trim() ||
    !voucherQuantity ||
    Number(voucherQuantity) < 0
  ) {
    alert('Nama, provider, dan jumlah voucher harus diisi dengan benar.');
    return;
  }

  const isEditing = editingVoucherId !== null;

  try {
    const response = await fetch(
      isEditing
        ? `/api/vouchers/${editingVoucherId}`
        : '/api/vouchers',
      {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          productName: voucherName.trim(),
          provider: voucherProvider.trim(),
          quota: voucherQuota.trim() || undefined,
          quantity: Number(voucherQuantity),
          price: Number(voucherPrice) || 0,
          expiryDate: voucherExpiry || undefined
        })
      }
    );

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menyimpan voucher');
    }

    await loadVoucherStocks(accessToken);

    showVoucherModal = false;
    editingVoucherId = null;

    alert(result.message);
  } catch (error) {
    console.error('Gagal menyimpan voucher:', error);
    alert(error instanceof Error ? error.message : 'Terjadi kesalahan.');
  }
}

async function deleteVoucherStock(id: number): Promise<void> {
  if (!confirm('Yakin ingin menghapus voucher ini?')) return;

  try {
    const response = await fetch(`/api/vouchers/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menghapus voucher');
    }

    await loadVoucherStocks(accessToken);
    alert(result.message);
  } catch (error) {
    console.error('Gagal menghapus voucher:', error);
    alert(error instanceof Error ? error.message : 'Terjadi kesalahan.');
  }
}


let physicalStocks = $state<PhysicalStock[]>([]);

let showPhysicalModal = $state(false);
let physicalName = $state('');
let physicalQuantity = $state('');
let editingPhysicalIndex = $state<number | null>(null);

function openPhysicalModal(): void {
  physicalName = '';
  physicalQuantity = '';
  editingPhysicalIndex = null;
  showPhysicalModal = true;
}
function openEditPhysicalModal(index: number): void {
  const item = physicalStocks[index];

  editingPhysicalIndex = index;
  physicalName = item.productName;
  physicalQuantity = String(item.quantity);
  showPhysicalModal = true;
}

async function savePhysicalStock(): Promise<void> {
  if (!physicalName.trim() || !physicalQuantity || Number(physicalQuantity) <= 0) {
    alert('Nama dan jumlah stok harus diisi.');
    return;
  }

  const isEditing = editingPhysicalIndex !== null;

  const url = isEditing
    ? `/api/physical-stocks/${physicalStocks[editingPhysicalIndex!].id}`
    : '/api/physical-stocks';

  const method = isEditing ? 'PUT' : 'POST';

  try {
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        productName: physicalName.trim(),
        quantity: Number(physicalQuantity)
      })
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menyimpan barang fisik');
    }

    await loadPhysicalStocks(accessToken);

    showPhysicalModal = false;
    editingPhysicalIndex = null;

    alert(result.message);
  } catch (error) {
    console.error('Gagal menyimpan barang fisik:', error);
    alert(error instanceof Error ? error.message : 'Terjadi kesalahan.');
  }
}
async function deletePhysicalStock(id: number): Promise<void> {
  if (!confirm('Yakin ingin menghapus barang ini?')) return;

  try {
    const response = await fetch(`/api/physical-stocks/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menghapus barang fisik');
    }

    await loadPhysicalStocks(accessToken);
    alert(result.message);
  } catch (error) {
    console.error('Gagal menghapus barang fisik:', error);
    alert(error instanceof Error ? error.message : 'Terjadi kesalahan.');
  }
}
async function markServerNotificationRead(serverId: number): Promise<boolean> {
  try {
    const response = await fetch(`/api/notifications/${serverId}/read`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    const result = await response.json();

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Gagal menandai notifikasi');
    }

    serverNotifications = serverNotifications.map((item) =>
      item.id === serverId ? { ...item, isRead: true } : item
    );

    return true;
  } catch (error) {
    console.error('Gagal menandai notifikasi:', error);
    return false;
  }
}

async function markNotificationRead(id: string): Promise<void> {
  if (id.startsWith('sys-')) {
    if (!readSystemAlertIds.includes(id)) {
      readSystemAlertIds = [...readSystemAlertIds, id];
    }
    return;
  }

  const ok = await markServerNotificationRead(Number(id.replace('srv-', '')));

  if (!ok) alert('Gagal menandai notifikasi sebagai dibaca.');
}

async function markAllNotificationsRead(): Promise<void> {
  readSystemAlertIds = Array.from(
    new Set([...readSystemAlertIds, ...systemAlerts.map((item) => item.id)])
  );

  const unread = serverNotifications.filter((item) => !item.isRead);
  const results = await Promise.all(
    unread.map((item) => markServerNotificationRead(item.id))
  );

  if (results.includes(false)) {
    alert('Sebagian notifikasi gagal ditandai sebagai dibaca.');
  }
}
</script>

{#if !isAuthenticated}
  <Login onLogin={handleLogin} />
{:else}
<div class="app-layout">
  <aside class="sidebar">
    <div class="brand">
      <div class="brand-logo">
        <img src={whdLogo} alt="WHD Counter Logo" />
      </div>
    </div>

    <div class="role-label">{userRole}</div>

    <nav class="navigation">
      {#each menus as menu}
        <button
          class:active={activePage === menu.name}
          class="nav-item"
          onclick={() => activePage = menu.name}
        >
          <span class="nav-icon">{menu.icon}</span>
          <span>{menu.name}</span>
          {#if menu.name === 'Notifikasi' && alerts.filter(alert => !alert.read).length > 0}
  <span class="notification-count">
    {alerts.filter(alert => !alert.read).length}
  </span>
{/if}
        </button>
      {/each}
    </nav>

    <div class="sidebar-bottom">
      <button
  class="nav-item"
  onclick={() => activePage = 'Pengaturan'}
>
  <span class="nav-icon">⚙</span>
  Pengaturan
</button>
      <button
  class="nav-item"
  onclick={handleLogout}
>
  <span class="nav-icon">⇥</span>
  Keluar
</button>
    </div>
  </aside>

  <main class="main-area">
    <header class="topbar">
      <div class="topbar-brand">
        <strong>{userRole}</strong>
        <span class="topbar-divider"></span>
        <div>
          <strong>WHD Counter</strong>
          <small>Kelola konter dengan lebih mudah ✦</small>
        </div>
      </div>

      <div class="topbar-right">
        <span class="date-label">▦ &nbsp; 3 Desember 2026</span>
        <div class="avatar">NL</div>
        <span class="user-name">{employeeName}⌄</span>
      </div>
    </header>

    <section class="page-content">
      {#if activePage === 'Dashboard'}
      {#if userRole === 'ADMIN'}
        <div class="page-heading">
          <div>
            <h1>Dashboard</h1>
            <p>Ringkasan aktivitas konter hari ini</p>
          </div>
          <span class="today-badge">● Hari ini</span>
        </div>

        <div class="stats-grid">
          {#each stats as item, i}
            <article class="stat-card">
              <div class="stat-top">
                <span class="stat-icon icon-{i}">{item.icon}</span>
                <span class="stat-title">{item.title}</span>
              </div>
              <h2>{item.value}</h2>
              <span class="stat-change">{item.change}</span>
            </article>
          {/each}
        </div>

        <div class="middle-grid">
          <article class="panel chart-panel">
            <div class="panel-heading">
              <div>
                <h3>▥ Grafik Keuangan</h3>
                <p>Pemasukan dan pengeluaran</p>
              </div>
              <select aria-label="Periode grafik">
                <option>7 Hari</option>
                <option>30 Hari</option>
                <option>90 Hari</option>
              </select>
            </div>

            <div class="chart-legend">
              <span><i class="dot income"></i> Pemasukan</span>
              <span><i class="dot expense"></i> Pengeluaran</span>
            </div>

            <div class="bar-chart">
              {#each chartData as item}
                <div class="bar-group">
                  <div class="bars">
                    <div class="bar income-bar" style={`height:${item.income}%`}></div>
                    <div class="bar expense-bar" style={`height:${item.expense}%`}></div>
                  </div>
                  <small>{item.day}</small>
                </div>
              {/each}
            </div>
          </article>

          <article class="panel stock-panel">
            <div class="panel-heading">
              <div>
                <h3>⬡ Kondisi Stok</h3>
                <p>Status persediaan saat ini</p>
              </div>
            </div>

            
{#each bankAccounts as account}
  <div class="stock-row">
    <div class="stock-icon">
      ▣
    </div>
    <div class="stock-details">
      <strong>{account.bankName}</strong>
      <small>{formatCurrency(String(account.balance))}</small>
    </div>
    <span class="status">Saldo Digital</span>
  </div>
{/each}

          </article>
        </div>

        <div class="bottom-grid">
          <article class="panel alert-panel">
            <div class="panel-heading">
              <h3>♧ Notifikasi Penting</h3>
              <button class="text-button" onclick={() => activePage = 'Notifikasi'}>Lihat Semua →</button>
            </div>

            {#each alerts.slice(0, 5) as alert (alert.id)}
              <div class="alert-row">
                <span class="alert-indicator {alert.type}">!</span>
                <span class="alert-message">{alert.message}</span>
                <small>{alert.time}</small>
              </div>
            {:else}
              <p class="empty-report">Belum ada notifikasi.</p>
            {/each}
          </article>

          <article class="panel transaction-panel">
            <div class="panel-heading">
              <h3>▤ Transaksi Terbaru</h3>
              <button class="text-button" onclick={() => activePage = 'Transaksi'}>Lihat Semua →</button>
            </div>

            <div class="table-wrapper">
              <table>
                <thead>
  <tr>
    <th>Produk</th>
    <th>Jumlah Stok</th>
    <th>Status</th>
    <th>Aksi</th>
  </tr>
</thead>
                <tbody>
                  {#each transactions.slice(0, 3) as item}
                    <tr>
                      <td>{item.product}</td>
<td>{item.amount}</td>
<td><span class="status-badge">{item.status}</span></td>
<td>
  <button class="action-button" onclick={() => openDetailModal(item)}>Detail</button>
</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </article>
        </div>
        {:else}
    <div class="page-heading">
      <div>
        <h1>Dashboard Karyawan</h1>
        <p>Ringkasan aktivitas operasional konter</p>
      </div>
      <span class="today-badge">● Hari ini</span>
    </div>
    <div class="stats-grid">
  <article class="stat-card">
    <div class="stat-top">
      <span class="stat-title">Total Transaksi</span>
    </div>
    <h2>{transactions.length}</h2>
    <span class="stat-change">Seluruh transaksi</span>
  </article>

  <article class="stat-card">
    <div class="stat-top">
      <span class="stat-title">Transaksi Selesai</span>
    </div>
    <h2>{transactions.filter(tx => tx.status === 'Selesai').length}</h2>
    <span class="stat-change">Berhasil diproses</span>
  </article>

  <article class="stat-card">
    <div class="stat-top">
      <span class="stat-title">Transaksi Pending</span>
    </div>
    <h2>{transactions.filter(tx => tx.status === 'Pending').length}</h2>
    <span class="stat-change">Menunggu proses</span>
  </article>
</div>

<article class="panel transaction-panel">
  <div class="panel-heading">
    <h3>Transaksi Terbaru</h3>
    <button class="text-button" onclick={() => activePage = 'Transaksi'}>
      Lihat Semua →
    </button>
  </div>

  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>Produk</th>
          <th>Jenis</th>
          <th>Nominal</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {#each transactions.slice(0, 5) as tx}
          <tr>
            <td>{tx.product}</td>
            <td>{tx.type}</td>
            <td>{tx.amount}</td>
            <td>
              <span class="status-badge status-{tx.status.toLowerCase()}">
                {tx.status}
              </span>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</article>

  {/if}
      {:else if activePage === 'Transaksi'}
      
      
        <div class="page-heading">
          <div>
            <h1>Transaksi</h1>
            <p>Kelola seluruh transaksi konter</p>
          </div>
          <div class="page-actions">
            <button class="primary-button" onclick={openAddModal}>
              + Tambah Transaksi
            </button>
          </div>
        </div>

        <div class="transaction-controls">
          <div class="search-box">
            <input
              type="text"
              placeholder="Cari produk, jenis, atau nominal..."
              bind:value={searchQuery}
            />
          </div>
          <div class="filter-box">
            <select bind:value={filterType}>
              {#each transactionTypes as type}
                <option value={type}>{type}</option>
              {/each}
            </select>
          </div>
        </div>

        {#if filteredTx.length > 0}
          <div class="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Produk</th>
                  <th>Jenis</th>
                  <th>Nominal</th>
                  <th>Status</th>
                  <th>Metode Bayar</th>
                  <th class="actions-col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {#each filteredTx as tx}
                  {@const correction = correctionFor(tx.id)}
                  <tr>
                    <td>{tx.date}</td>
                    <td>{tx.product}</td>
                    <td><span class="type-tag">{tx.type}</span></td>
                    <td>{tx.amount}</td>
                    <td><span class="status-badge status-{tx.status.toLowerCase()}">{tx.status}</span></td>
                    <td>{tx.paymentMethod}</td>
                    <td class="actions-col">
  {#if isAdmin}
    <button class="icon-button detail" onclick={() => openDetailModal(tx)} title="Detail">👁</button>
    <button class="icon-button edit" onclick={() => openEditModal(tx)} title="Edit">✏</button>
    <button class="icon-button delete" onclick={() => openDeleteModal(tx.id)} title="Hapus">🗑</button>
  {:else}
    {#if correction?.status === 'Menunggu'}
      <button class="correction-chip pending" disabled>
        <span aria-hidden="true">⏳</span>
        Menunggu persetujuan
      </button>
    {:else if correction?.status === 'Disetujui'}
      <button
        class="correction-chip approved"
        onclick={() => openEditModal(tx)}
      >
        <span aria-hidden="true">✔</span>
        Edit sekarang
      </button>
    {:else}
      <button
        class="correction-chip"
        title={correction?.status === 'Ditolak'
          ? 'Pengajuan sebelumnya ditolak Admin'
          : ''}
        onclick={() => {
          viewingTransaction = { ...tx };
          openCorrectionModal();
        }}
      >
        <span aria-hidden="true">✎</span>
        {correction?.status === 'Ditolak' ? 'Ajukan Ulang' : 'Ajukan Koreksi'}
      </button>
    {/if}
  {/if}
</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else}
          <div class="empty-state">
            <div class="empty-icon">📭</div>
            <h3>{transactionsLoading ? 'Memuat transaksi...' : 'Tidak ada transaksi ditemukan'}</h3>
            <p>Coba ubah kata kunci pencarian atau filter jenis transaksi.</p>
            {#if isAdmin}
              <button class="primary-button" onclick={openAddModal}>Tambah Transaksi Pertama</button>
            {/if}
          </div>
        {/if}

      {:else if activePage === 'Stok'}
        <div class="page-heading">
          <div>
            <h1>Stok</h1>
            <p>Kelola persediaan stok hybrid konter</p>
          </div>
          
        </div>

        <div class="stock-tabs">
          {#each ['Saldo Digital', 'Voucher / Kuota', 'Barang Fisik'] as tab}
            <button
              class:active={activeStockTab === tab}
              class="stock-tab"
              onclick={() => activeStockTab = tab}
            >
              {tab}
            </button>
          {/each}
        </div>

        {#if activeStockTab === 'Saldo Digital'}
          <div class="stock-summary-grid">
            <article class="panel stock-summary-card">
              <span>Total Saldo Digital</span>
              <h2>
  Rp {bankAccounts.reduce(
    (total, item) => total + item.balance,
    0
  ).toLocaleString('id-ID')}
</h2>
              <small>Total dari semua rekening</small>
            </article>

            <article class="panel stock-summary-card">
              <span>Low Balance Alert</span>
              <h2>Rp 100.000</h2>
              <small>Batas minimum saldo</small>
            </article>

            <article class="panel stock-history-card">
              <div class="panel-heading">
                <h3>Riwayat Saldo</h3>
                <span>7 Hari</span>
              </div>
              <div class="stock-history-bars">
                {#each [45, 65, 50, 80, 60, 90, 70, 85, 55, 75] as height}
                  <div style={`height: ${height}%`}></div>
                {/each}
              </div>
            </article>
          </div>

          <article class="panel stock-table-panel">
            <div class="panel-heading">
              <div>
                <h3>Daftar Saldo Digital</h3>
                <p>Saldo tersedia berdasarkan provider</p>
              </div>
            </div>

            
<div class="table-wrapper">
  <table>
    <thead>
      <tr>
        <th>Nama Bank</th>
        <th>Nomor Rekening</th>
        <th>Saldo Tersedia</th>
        <th>Status</th>
        {#if isAdmin}
          <th>Aksi</th>
        {/if}
        
      </tr>
    </thead>
    <tbody>
      {#each bankAccounts as item}
        <tr>
          <td>{item.bankName}</td>
          <td>{item.accountNumber ?? '-'}</td>
          <td>Rp {item.balance.toLocaleString('id-ID')}</td>
          <td>
            <span class="status-badge">
              {item.balance < 100000 ? 'Saldo Menipis' : 'Normal'}
            </span>
          </td>
          <td>
          {#if isAdmin}
  <div class="stock-action-buttons">
    <button
      class="stock-action-button add"
      title="Tambah modal"
      onclick={() => {
        openTopUpModal();
        topUpProvider = item.bankName;
      }}
    >
      ＋
    </button>

    <button
      class="stock-action-button edit"
      title="Koreksi saldo"
      onclick={() => openAdjustModal(item.id)}
    >
      ✎
    </button>
  </div>
  {/if}
</td>
        </tr>
      {:else}
        <tr>
          <td colspan="5" style="text-align: center;">
            Belum ada data rekening
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
</article>
          <article class="panel stock-table-panel">
  <div class="panel-heading">
    <div>
      <h3>Riwayat Pergerakan Saldo</h3>
      <p>Catatan penambahan dan penggunaan saldo rekening</p>
    </div>
  </div>

  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>Rekening</th>
          <th>Keterangan</th>
          <th>Saldo Sebelum</th>
          <th>Perubahan</th>
          <th>Saldo Sesudah</th>
        </tr>
      </thead>
      <tbody>
        {#each balanceHistory as item (item.bankAccountId + '-' + item.id)}
          <tr>
            <td>{formatMovementDate(item.createdAt)}</td>
            <td>{item.bankName}</td>
            <td>{item.description || movementTypeLabel(item.type)}</td>
            <td>Rp {item.balanceBefore.toLocaleString('id-ID')}</td>
            <td>
              <span class="status-badge {isMovementIn(item) ? 'status-selesai' : 'status-gagal'}">
                {isMovementIn(item) ? '+' : '-'} Rp {item.amount.toLocaleString('id-ID')}
              </span>
            </td>
            <td>Rp {item.balanceAfter.toLocaleString('id-ID')}</td>
          </tr>
        {:else}
          <tr>
            <td colspan="6" style="text-align: center;">
              Belum ada riwayat pergerakan saldo
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</article>      
        {:else if activeStockTab === 'Voucher / Kuota'}
          <article class="panel stock-table-panel">
            <div class="panel-heading">
              <div>
                <h3>Daftar Voucher / Kuota</h3>
                <p>Pantau jumlah dan masa berlaku voucher</p>
              </div>
              {#if isAdmin}
              {#if isAdmin}
  <button class="primary-button" onclick={openVoucherModal}>
    + Tambah Stok
  </button>
{/if}
              {/if}
            </div>

            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Nama Produk</th>
                    <th>Jumlah</th>
                    <th>Kedaluwarsa</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  
{#each voucherStocks as item}
  <tr>
    <td>{item.productName}</td>
    <td>{item.provider}</td>
    <td>{item.quota ?? '-'}</td>
    <td>{item.quantity} item</td>
    <td>
      {item.expiryDate
        ? new Date(item.expiryDate).toLocaleDateString('id-ID')
        : '-'}
    </td>
    <td>
      <span class="status-badge">
        {item.quantity <= 5
          ? 'Stok Menipis'
          : item.expiryDate && new Date(item.expiryDate) <= new Date()
            ? 'Kedaluwarsa'
            : 'Normal'}
      </span>
    </td>

    {#if isAdmin}
      <td>
        <div class="stock-action-buttons">
          <button
            class="stock-action-button edit"
            title="Edit voucher"
            onclick={() => openEditVoucherModal(item.id)}
          >
            ✎
          </button>

          <button
            class="stock-action-button delete"
            title="Hapus voucher"
            onclick={() => deleteVoucherStock(item.id)}
          >
            🗑
          </button>
        </div>
      </td>
    {/if}
  </tr>
{/each}

                </tbody>
              </table>
            </div>
          </article>

        {:else}

          <article class="panel stock-table-panel">
            <div class="panel-heading">
              <div>
                <h3>Daftar Barang Fisik</h3>
                <p>Pantau jumlah dan pergerakan barang</p>
              </div>
              {#if isAdmin}
              {#if isAdmin}
  <button class="primary-button" onclick={openPhysicalModal}>
    + Tambah Stok
  </button>
{/if}
  {/if}
            </div>

            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Nama Barang</th>
                    <th>Stok Tersedia</th>
                    <th>Status</th>
                    {#if isAdmin}
                      <th>Aksi</th>
                    {/if}
                  
                  </tr>
                </thead>
                <tbody>
                  {#each physicalStocks as item}
  <tr>
    <td>{item.productName}</td>
    <td>{item.quantity} item</td>
    <td>
      <span class="status-badge">
        {item.quantity <= 5 ? 'Stok Menipis' : 'Normal'}
      </span>
    </td>

    {#if isAdmin}
      <td>
        <div class="stock-action-buttons">
          {#if isAdmin}
  <button
    class="stock-action-button edit"
    title="Edit stok"
    onclick={() => openEditPhysicalModal(physicalStocks.indexOf(item))}
  >
    ✎
  </button>
{/if}

          {#if isAdmin}
  <button
    class="stock-action-button delete"
    title="Hapus stok"
    onclick={() => deletePhysicalStock(item.id)}
  >
    🗑
  </button>
{/if}
        </div>
      </td>
    {/if}
  </tr>
{/each}
                </tbody>
              </table>
            </div>
          </article>
        {/if}
        {:else if activePage === 'Notifikasi'}
  <div class="page-heading">
    <div>
      <h1>Notifikasi</h1>
      <p>Peringatan dan informasi penting</p>
    </div>

    <button
      class="primary-button"
      onclick={markAllNotificationsRead}
    >
      Tandai Semua Dibaca
    </button>
  </div>
{#if isAdmin}
  <div class="panel">
    <h3>Pengajuan Koreksi Transaksi</h3>
    {#each corrections.slice(0, 20) as correction (correction.id)}
      <div class="notification-card">
        <div class="notification-content">
          <strong>
            Transaksi #{correction.transactionId} · {correction.transactionProduct}
          </strong>
          <p>{correction.reason}</p>
          <small>
            Diajukan {correction.requesterName} ·
            {formatNotificationTime(correction.createdAt)} ·
            Status: {correction.status}
          </small>

          {#if correction.status === 'Menunggu'}
            <div class="correction-actions">
              <button
                class="primary-button"
                onclick={() => approveCorrection(correction.id)}
                disabled={correctionBusyId !== null}
              >
                Setujui
              </button>

              <button
                class="secondary-button"
                onclick={() => rejectCorrection(correction.id)}
                disabled={correctionBusyId !== null}
              >
                Tolak
              </button>
            </div>
          {/if}
        </div>
      </div>
    {:else}
      <p>Belum ada pengajuan koreksi dari Karyawan.</p>
    {/each}
  </div>
{/if}
  <div class="notification-tabs">
    {#each ['Semua', 'Pengajuan Koreksi', 'Low Balance', 'Expiry Alert', 'Info'] as tab}
      <button
        class:active={activeNotificationFilter === tab}
        onclick={() => activeNotificationFilter = tab}
      >
        {tab}
      </button>
    {/each}
  </div>

  <div class="notification-list">
    {#each filteredAlerts as alert (alert.id)}
      <article class:unread={!alert.read} class="notification-card">
        <div class="notification-content">
          <span class="notification-type">{alert.category}</span>
          {#if alert.title}<strong>{alert.title}</strong>{/if}
          <p>{alert.message}</p>
          <small>{alert.time}</small>
        </div>

        <button
          class="text-button"
          onclick={() => markNotificationRead(alert.id)}
          disabled={alert.read}
        >
          {alert.read ? 'Sudah Dibaca' : 'Tandai Dibaca'}
        </button>
      </article>
    {:else}
      <article class="panel">
        Belum ada notifikasi dalam kategori ini.
      </article>
    {/each}
  </div>
        {:else if activePage === 'Profil'}
        <div class="page-heading">
          <div>
            <h1>Profil Karyawan</h1>
            <p>Informasi akun dan identitas karyawan</p>
          </div>
        </div>

        <div class="panel profile-panel">
          <div class="profile-header">
  <div class="profile-avatar">
    {employeeName.charAt(0).toUpperCase()}
  </div>

  <div class="profile-info">
    <h2>{employeeName}</h2>
    <p>{employeeEmail}</p>
    <span class="status-badge">Aktif</span>
  </div>

  <div class="profile-actions">
    <button class="primary-button" onclick={openProfileModal}>
      ✏ Edit Profil
    </button>

    <button
      class="secondary-button"
      onclick={() => alert('Fitur ganti password akan tersedia setelah autentikasi backend terhubung.')}
    >
      🔒 Ganti Password
    </button>
  </div>
</div>

          <div class="profile-details">
            <div>
              <label>Nama Lengkap</label>
              <p>{employeeName}</p>
            </div>
            <div>
  <label>ID Karyawan</label>
  <p>{employeeCode}</p>
</div>
<div>
  <label>Tanggal Bergabung</label>
  <p>{employeeJoined}</p>
</div>
            <div>
              <label>Email</label>
              <p>{employeeEmail}</p>
            </div>
            <div>
              <label>Jabatan</label>
              <p>Karyawan</p>
            </div>
            <div>
              <label>Status Akun</label>
              <p>Aktif</p>
            </div>
          </div>
        </div>
      {:else if activePage === 'Laporan'}
  <div class="page-heading">
    <div>
      <h1>Laporan</h1>
      <p>Ringkasan dan analisis aktivitas operasional konter</p>
    </div>
    <span class="today-badge">ADMIN</span>
  </div>
<div class="report-filter">
  <label>Periode Laporan</label>
  <select bind:value={reportPeriod}>
    <option value="Hari Ini">Hari Ini</option>
    <option value="Minggu Ini">Minggu Ini</option>
    <option value="Bulan Ini">Bulan Ini</option>
    <option value="Custom">Pilih Tanggal</option>
  </select>
</div>

{#if reportPeriod === 'Custom'}
  <div class="report-custom-date">
    <div>
      <label>Dari Tanggal</label>
      <input type="date" bind:value={customStartDate} />
    </div>
    <div>
      <label>Sampai Tanggal</label>
      <input type="date" bind:value={customEndDate} />
    </div>
  </div>
{/if}

<div class="report-summary">
  <div class="report-card">
    <span>Total Pemasukan</span>
    <h2>Rp {totalPemasukan.toLocaleString('id-ID')}</h2>
    <p>Dari transaksi yang selesai</p>
  </div>

  <div class="report-card">
    <span>Total Transaksi</span>
    <h2>{totalTransaksi}</h2>
    <p>Transaksi berhasil</p>
  </div>
</div>
<div class="panel report-chart-panel">
  <h3>Grafik Pemasukan Bulanan</h3>
  <div class="monthly-chart">
    {#each monthlyRevenue as item}
      <div class="chart-column">
        <span class="chart-value">
          {item.total > 0
            ? 'Rp ' + item.total.toLocaleString('id-ID')
            : '-'}
        </span>

        <div class="chart-bar-wrapper">
          <div
            class="chart-bar"
            style={`height: ${item.total > 0
              ? Math.max(
                  (item.total / Math.max(...monthlyRevenue.map((m) => m.total))) * 100,
                  4
                )
              : 0}%`}
          ></div>
        </div>

        <span class="chart-month">{item.month}</span>
      </div>
    {/each}
  </div>
</div>
<div class="panel best-selling-panel">
  <h3>Produk Terlaris</h3>

  {#if bestSellingProducts.length > 0}
    <div class="best-selling-list">
      {#each bestSellingProducts as item, index}
        <div class="best-selling-item">
          <div class="best-selling-info">
            <span class="best-selling-rank">{index + 1}</span>
            <span>{item.product}</span>
          </div>
          <strong>{item.total} Transaksi</strong>
        </div>
      {/each}
    </div>
  {:else}
    <p class="empty-report">Belum ada transaksi berhasil.</p>
  {/if}
</div>
<div class="panel report-table-panel">
  <h3>Riwayat Transaksi</h3>

  <table>
    <thead>
      <tr>
        <th>Tanggal</th>
        <th>Produk</th>
        <th>Kategori</th>
        <th>Nominal</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      {#each filteredReportTransactions as item}
        <tr>
          <td>{item.date}</td>
          <td>{item.product}</td>
          <td>{item.type}</td>
          <td>{item.amount}</td>
          <td>{item.status}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

{:else if activePage === 'Pengguna'}
  <div class="page-heading">
    <div>
      <h1>Manajemen Pengguna</h1>
      <p>Kelola akun admin dan karyawan konter</p>
    </div>
    <span class="today-badge">ADMIN</span>
  </div>

  <div class="report-summary">
    <div class="report-card">
      <span>Total Pengguna</span>
      <h2>{users.length}</h2>
      <p>Akun terdaftar</p>
    </div>

    <div class="report-card">
      <span>Pengguna Aktif</span>
      <h2>{users.filter(user => user.status === 'Aktif').length}</h2>
      <p>Akun yang aktif</p>
    </div>
  </div>

  <div class="panel report-table-panel user-table-panel">
    <div class="panel-heading-row">
  <h3>Daftar Pengguna</h3>
  <button
  class="primary-button"
  onclick={() => {
    resetUserForm();
    showUserModal = true;
  }}
>
  + Tambah Pengguna
</button>
</div>

    <table>
      <thead>
        <tr>
          <th>Nama</th>
          <th>Email</th>
          <th>Role</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {#each users as user (user.id)}
          <tr>
            <td>{user.name}</td>
            <td>{user.email}</td>
            <td>{user.role}</td>
            <td>
  <span class:status-active={user.status === 'Aktif'} class:status-inactive={user.status === 'Nonaktif'}>
    {user.status}
  </span>
</td>
<td>
{#if isAdmin && user.role !== 'Admin'}
  <div class="stock-action-buttons">
    <button
      class="stock-action-button"
      title="Edit Pengguna"
      onclick={() => editUser(user)}
    >✎</button>
    {#if user.status === 'Aktif'}
      <button
        class="stock-action-button"
        title="Nonaktifkan Pengguna"
        onclick={() => deleteUser(user.id)}
      >🗑</button>
    {/if}
  </div>
{/if}
  
</td>
          </tr>
        {:else}
          <tr>
            <td colspan="5" style="text-align: center;">
              Belum ada data pengguna
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {:else if activePage === 'Pengaturan'}
  <div class="page-settings">
    <div class="page-heading">
      <div>
        <h1>Pengaturan</h1>
        <p>Kelola informasi dan preferensi aplikasi WHD Counter</p>
      </div>
      <span class="today-badge">ADMIN</span>
    </div>

    <div class="panel">
      <h3>Informasi Akun</h3>

      <div class="form-group">
        <label>Nama Pengguna</label>
        <input type="text" value={employeeName} disabled />
      </div>

      <div class="form-group">
        <label>Email</label>
        <input type="email" value={employeeEmail} disabled />
      </div>

      <div class="form-group">
        <label>Role</label>
        <input type="text" value="Administrator" disabled />
      </div>
    </div>

    <div class="panel" style="margin-top: 24px;">
      <h3>Preferensi Aplikasi</h3>

      <div class="form-group">
        <label>Nama Aplikasi</label>
        <input type="text" value="WHD Counter" disabled />
      </div>

      <div class="form-group">
        <label>Deskripsi</label>
        <input
          type="text"
          value="Sistem Manajemen Operasional Konter"
          disabled
        />
      </div>
    </div>
  </div>
      {/if}
{#if showUserModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>{editingUserId !== null ? 'Edit Pengguna' : 'Tambah Pengguna'}</h3>
        <button
          class="modal-close"
          onclick={resetUserForm}
        >✕</button>
      </div>

      <div class="form-group">
        <label>Nama Lengkap</label>
        <input
          type="text"
          placeholder="Masukkan nama lengkap"
          bind:value={newUser.name}
        />
      </div>

      <div class="form-group">
        <label>Email</label>
        <input
          type="email"
          placeholder="Masukkan email"
          bind:value={newUser.email}
        />
      </div>

      {#if editingUserId === null}
        <div class="form-group">
          <label>Password</label>
          <input
            type="password"
            placeholder="Minimal 6 karakter"
            bind:value={newUser.password}
          />
        </div>
      {/if}

      <div class="form-group">
        <label>Role</label>
        <input type="text" value={newUser.role} disabled />
        <small>Akun baru selalu berperan sebagai Karyawan.</small>
      </div>

      {#if editingUserId !== null}
        <div class="form-group">
          <label>Status</label>
          <select bind:value={newUser.status}>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>
      {/if}

      <div class="form-actions">
        <button
          class="secondary-button"
          onclick={resetUserForm}
        >Batal</button>

        <button class="primary-button" onclick={addUser} disabled={userSaving}>
          {userSaving
            ? 'Menyimpan...'
            : editingUserId !== null
              ? 'Simpan Perubahan'
              : 'Simpan Pengguna'}
        </button>
      </div>
    </div>
  </div>
{/if}
    </section>
  </main>

{#if showTopUpModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>Tambah Modal Rekening</h3>
        <button class="modal-close" onclick={() => showTopUpModal = false}>✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
<label>Rekening Bank</label>
<select bind:value={topUpProvider}>
  {#each bankAccounts as account}
    <option value={account.bankName}>{account.bankName}</option>
  {/each}
</select>
        </div>

        <div class="form-group">
          <label>Nominal Modal (Rp)</label>
          <input type="number" min="1" bind:value={topUpAmount} placeholder="Contoh: 100000" />
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={() => showTopUpModal = false}>Batal</button>
        <button
  class="primary-button"
  onclick={saveTopUp}
  disabled={!topUpAmount || Number(topUpAmount) <= 0 || topUpSaving}
>
  {topUpSaving ? 'Menyimpan...' : 'Simpan Modal'}
</button>
      </div>
    </div>
  </div>
{/if}

{#if showVoucherModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>
          {editingVoucherId !== null
            ? 'Edit Stok Voucher / Kuota'
            : 'Tambah Stok Voucher / Kuota'}
        </h3>
        <button class="modal-close" onclick={() => showVoucherModal = false}>
          ✕
        </button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label>Nama Voucher / Kuota</label>
          <input
            type="text"
            bind:value={voucherName}
            placeholder="Contoh: Voucher XL 10GB"
          />
        </div>

        <div class="form-group">
          <label>Provider</label>
          <input
            type="text"
            bind:value={voucherProvider}
            placeholder="Contoh: XL, Telkomsel, Indosat"
          />
        </div>

        <div class="form-group">
          <label>Kuota</label>
          <input
            type="text"
            bind:value={voucherQuota}
            placeholder="Contoh: 10GB"
          />
        </div>

        <div class="form-group">
          <label>Jumlah Stok</label>
          <input
            type="number"
            min="0"
            bind:value={voucherQuantity}
            placeholder="Contoh: 20"
          />
        </div>

        <div class="form-group">
          <label>Harga</label>
          <input
            type="number"
            min="0"
            bind:value={voucherPrice}
            placeholder="Contoh: 25000"
          />
        </div>

        <div class="form-group">
          <label>Tanggal Kedaluwarsa</label>
          <input type="date" bind:value={voucherExpiry} />
        </div>
      </div>

      <div class="modal-footer">
        <button
          class="secondary-button"
          onclick={() => showVoucherModal = false}
        >
          Batal
        </button>

        <button
          class="primary-button"
          onclick={saveVoucherStock}
          disabled={!voucherName.trim() || !voucherProvider.trim() || !voucherQuantity || Number(voucherQuantity) < 0}
        >
          {editingVoucherId !== null ? 'Simpan Perubahan' : 'Simpan Stok'}
        </button>
      </div>
    </div>
  </div>
{/if}

{#if showAdjustModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>Koreksi Saldo Rekening</h3>
        <button
          class="modal-close"
          onclick={() => showAdjustModal = false}
        >
          ✕
        </button>
      </div>

      <div class="modal-body">
        {#if adjustAccount}
          <div class="form-group">
            <label>Rekening</label>
            <p>
              {adjustAccount.bankName} — saldo saat ini
              Rp {adjustAccount.balance.toLocaleString('id-ID')}
            </p>
          </div>
        {/if}

        <div class="form-group">
          <label>Nominal Koreksi (Rp)</label>
          <input
            type="number"
            bind:value={adjustAmount}
            placeholder="Contoh: -50000 (kurangi) atau 50000 (tambah)"
          />
        </div>

        <div class="form-group">
          <label>Alasan Koreksi</label>
          <input
            type="text"
            maxlength="200"
            bind:value={adjustReason}
            placeholder="Contoh: Salah ketik nominal top up"
          />
        </div>

        <small>
          Riwayat lama tidak diubah. Koreksi dicatat sebagai baris baru di riwayat saldo.
        </small>
      </div>

      <div class="modal-footer">
        <button
          class="secondary-button"
          onclick={() => showAdjustModal = false}
        >
          Batal
        </button>
        <button
          class="primary-button"
          onclick={saveAdjust}
          disabled={!adjustAmount || Number(adjustAmount) === 0 || adjustReason.trim().length < 3 || adjustSaving}
        >
          {adjustSaving ? 'Menyimpan...' : 'Simpan Koreksi'}
        </button>
      </div>
    </div>
  </div>
{/if}
{#if showPhysicalModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>
  {editingPhysicalIndex !== null ? 'Edit Stok Barang Fisik' : 'Tambah Stok Barang Fisik'}
</h3>
        <button class="modal-close" onclick={() => showPhysicalModal = false}>✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label>Nama Barang</label>
          <input
            type="text"
            bind:value={physicalName}
            placeholder="Contoh: Casing HP"
          />
        </div>

        <div class="form-group">
          <label>Jumlah Stok</label>
          <input
            type="number"
            min="1"
            bind:value={physicalQuantity}
            placeholder="Contoh: 15"
          />
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={() => showPhysicalModal = false}>
          Batal
        </button>
        <button
          class="primary-button"
          onclick={savePhysicalStock}
          disabled={!physicalName || !physicalQuantity || Number(physicalQuantity) <= 0}
        >
          Simpan Stok
        </button>
      </div>
    </div>
  </div>
{/if}
{#if activeModal}
  <button
    type="button"
    class="modal-overlay"
    aria-label="Tutup modal"
    onclick={closeModal}
  ></button>

  <!-- Add / Edit Modal -->
  {#if activeModal === 'add' || activeModal === 'edit'}
    <div class="modal">
      <div class="modal-header">
        <h3>{editingTransaction ? 'Edit Transaksi' : 'Tambah Transaksi'}</h3>
        <button class="modal-close" onclick={closeModal}>✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label for="form-date">Tanggal</label>
          <input id="form-date" type="date" bind:value={formDate} />
        </div>

        <div class="form-group">
          <label for="form-product">Produk</label>
          
{#if formType === 'Fisik'}
  <select
    id="form-product"
    bind:value={formStockProductId}
    onchange={() => {
      const selected = physicalStocks.find(
        (item) => item.id === Number(formStockProductId)
      );

      formProduct = selected?.productName ?? '';
    }}
  >
    <option value="">Pilih barang fisik</option>
    {#each physicalStocks as item}
      <option value={item.id}>
        {item.productName} — Stok: {item.quantity}
      </option>
    {/each}
  </select>
{:else if formType === 'Voucher'}
  <select
    id="form-product"
    bind:value={formStockProductId}
    onchange={() => {
      const selected = voucherStocks.find(
        (item) => item.id === Number(formStockProductId)
      );

      formProduct = selected?.productName ?? '';
    }}
  >
    <option value="">Pilih voucher</option>
    {#each voucherStocks as item}
      <option value={item.id}>
        {item.productName} ({item.provider}) — Stok: {item.quantity}
      </option>
    {/each}
  </select>
{:else}

  <input
    id="form-product"
    type="text"
    bind:value={formProduct}
    placeholder="Contoh: Pulsa Telkomsel 25K"
  />
{/if}
        </div>

        {#if formType === 'Fisik' || formType === 'Voucher'}
          <div class="form-group">
            <label for="form-stock-quantity">Jumlah Stok Terjual</label>
            <input
              id="form-stock-quantity"
              type="number"
              min="1"
              bind:value={formStockQuantity}
              placeholder="Masukkan jumlah"
            />
          </div>
        {/if}

        <div class="form-group">
          <label for="form-type">Jenis Transaksi</label>
          
<select id="form-type" bind:value={formType}>
  {#each ['Pulsa', 'Kuota', 'Voucher', 'Top Up', 'Transfer', 'Fisik'] as type}
    <option value={type}>{type}</option>
  {/each}
</select>

        </div>

        <div class="form-group">
          <label for="form-amount">Nominal (Rp)</label>
          <input id="form-amount" type="text" bind:value={formAmount} placeholder="Contoh: 25000" />
        </div>

        <div class="form-group">
          <label for="form-status">Status</label>
          <select id="form-status" bind:value={formStatus}>
            <option value="Selesai">Selesai</option>
            <option value="Pending">Pending</option>
            <option value="Gagal">Gagal</option>
          </select>
        </div>

        <div class="form-group">
          <label for="form-payment">Metode Pembayaran</label>
          <select id="form-payment" bind:value={formPaymentMethod}>
            <option value="Tunai">Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="Transfer">Transfer</option>
            <option value="E-Wallet">E-Wallet</option>
          </select>
        </div>

        <div class="form-group">
          <label for="form-notes">Catatan</label>
          <textarea id="form-notes" bind:value={formNotes} rows="2" placeholder="Catatan tambahan (opsional)"></textarea>
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={closeModal}>Batal</button>
        <button class="primary-button" onclick={saveTransaction}>
          {editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
        </button>
      </div>
    </div>
  {/if}

  <!-- Detail Modal -->
  {#if activeModal === 'detail'}
    <div class="modal">
      <div class="modal-header">
        <h3>Detail Transaksi</h3>
        <button class="modal-close" onclick={closeModal}>✕</button>
      </div>

      <div class="modal-body">
        {#if viewingTransaction}
          <div class="detail-row">
            <strong>ID Transaksi</strong>
            <span>#{viewingTransaction.id}</span>
          </div>
          <div class="detail-row">
            <strong>Tanggal</strong>
            <span>{viewingTransaction.date}</span>
          </div>
          <div class="detail-row">
            <strong>Produk</strong>
            <span>{viewingTransaction.product}</span>
          </div>
          <div class="detail-row">
            <strong>Jenis</strong>
            <span><span class="type-tag">{viewingTransaction.type}</span></span>
          </div>
          <div class="detail-row">
            <strong>Nominal</strong>
            <span>{viewingTransaction.amount}</span>
          </div>
          <div class="detail-row">
            <strong>Status</strong>
            <span><span class="status-badge status-{viewingTransaction.status.toLowerCase()}">{viewingTransaction.status}</span></span>
          </div>
          <div class="detail-row">
            <strong>Metode Pembayaran</strong>
            <span>{viewingTransaction.paymentMethod}</span>
          </div>
          {#if viewingTransaction.notes}
            <div class="detail-row">
              <strong>Catatan</strong>
              <span>{viewingTransaction.notes}</span>
            </div>
          {/if}
        {/if}
      </div>

      <div class="modal-footer">
  <button class="secondary-button" onclick={closeModal}>
    Tutup
  </button>
</div>
    </div>
  {/if}
{#if activeModal === 'correction'}
  <div class="modal">
    <div class="modal-header">
      <h3>Ajukan Koreksi Transaksi</h3>
      <button class="modal-close" onclick={closeModal} aria-label="Tutup">✕</button>
    </div>

    <div class="modal-body">
      {#if viewingTransaction}
        <div class="correction-summary">
          <div>
            <small>Transaksi</small>
            <strong>#{viewingTransaction.id}</strong>
          </div>
          <div>
            <small>Tanggal</small>
            <strong>{viewingTransaction.date}</strong>
          </div>
          <div>
            <small>Produk</small>
            <strong>{viewingTransaction.product}</strong>
          </div>
          <div>
            <small>Nominal</small>
            <strong>{viewingTransaction.amount}</strong>
          </div>
        </div>
      {/if}

      <div class="form-group">
        <label for="correction-reason">Alasan koreksi</label>
        <textarea
          id="correction-reason"
          bind:value={correctionReason}
          maxlength="500"
          rows="5"
          placeholder="Contoh: Nominal salah ketik, seharusnya Rp 50.000."
        ></textarea>
        <div class="field-hint">
          <span>Minimal 10 huruf</span>
          <span>{correctionReason.length}/500</span>
        </div>
      </div>
    </div>

    <div class="modal-footer">
      <button class="secondary-button" onclick={closeModal}>
        Batal
      </button>
      <button
        class="primary-button"
        onclick={saveCorrection}
        disabled={correctionReason.trim().length < 10 || correctionSending}
      >
        {correctionSending ? 'Mengirim...' : 'Kirim Pengajuan'}
      </button>
    </div>
  </div>
{/if}
  <!-- Delete Confirmation Modal -->
  {#if activeModal === 'delete'}
    <div class="modal">
      <div class="modal-header">
        <h3>Hapus Transaksi</h3>
        <button class="modal-close" onclick={closeModal}>✕</button>
      </div>

      <div class="modal-body">
        <p>Apakah Anda yakin ingin menghapus transaksi ini?</p>
        <p class="delete-warning">Tindakan ini tidak dapat diurungkan.</p>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={closeModal}>Batal</button>
        <button class="primary-button danger" onclick={confirmDelete}>Hapus</button>
      </div>
    </div>
  {/if}
    {/if}

  <!-- Edit Profile Modal -->
  {#if showProfileModal}
    <div class="modal">
      <div class="modal-header">
        <h3>Edit Profil</h3>
        <button class="modal-close" onclick={() => showProfileModal = false}>
          ✕
        </button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label>Nama Lengkap</label>
          <input bind:value={profileNameDraft} maxlength="100" placeholder="Masukkan nama lengkap" />
        </div>

        <div class="form-group">
          <label>Email</label>
          <input type="email" value={employeeEmail} disabled />
          <small>Email tidak bisa diubah karena dipakai untuk login.</small>
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={() => showProfileModal = false}>
          Batal
        </button>
        <button
  class="primary-button"
  onclick={saveProfile}
  disabled={profileSaving}
>
  {profileSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
</button>
      </div>
    </div>
  
{/if}
</div>
{/if}